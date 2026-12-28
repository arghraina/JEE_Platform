import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import { readFile } from "node:fs/promises";
import path from "node:path";

const app = express();

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/Mocks";
const AI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || "http://localhost:5173"
}));

app.use(express.json({ limit: "2mb" }));

// MongoDB connection
let dbPromise;

const connectDB = () => {
  dbPromise ??= mongoose.connect(MONGO_URI, {
    dbName: "Mocks"
  }).catch((err) => {
    dbPromise = undefined;
    throw err;
  });

  return dbPromise;
};

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error("MongoDB connection error:", err);

    res.status(500).json({
      error: "Database connection failed"
    });
  }
});

// Check whether a question is numerical
const isNumericalQuestion = (q) => {
  const type = String(
    q.questionType || q.type || q.answerType || ""
  ).toLowerCase();

  return (
    ["numerical", "numeric", "integer"].includes(type) ||
    !Array.isArray(q.options) ||
    q.options.length === 0
  );
};

// Round numerical answers to two decimal places
const normalizeNumericalAnswer = (value) => {
  if (value === null || value === undefined || String(value).trim() === "") {
    return null;
  }

  const number = Number(String(value).trim());

  if (!Number.isFinite(number)) {
    return null;
  }

  return Math.round((number + Number.EPSILON) * 100) / 100;
};

// Determine whether a candidate answer is correct
const checkAnswer = (q, selected) => {
  if (selected === null || selected === undefined || String(selected).trim() === "") {
    return false;
  }

  if (isNumericalQuestion(q)) {
    const studentAnswer = normalizeNumericalAnswer(selected);
    const correctAnswer = normalizeNumericalAnswer(q.correctAnswer);

    return (
      studentAnswer !== null &&
      correctAnswer !== null &&
      studentAnswer === correctAnswer
    );
  }

  return String(selected) === String(q.correctAnswer);
};

// Load question image for Gemini
const imagePart = async (image) => {
  if (!image || typeof image !== "string") {
    throw new Error("Question image path is missing");
  }

  let buffer;
  let mimeType = "";

  // Support data URLs
  if (image.startsWith("data:image/")) {
    const match = image.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/i);

    if (!match) {
      throw new Error("Unsupported image data format");
    }

    mimeType = match[1].toLowerCase();
    buffer = Buffer.from(match[2], "base64");
  }

  // Support remote HTTPS images
  else if (/^https:\/\//i.test(image)) {
    const url = new URL(image);

    const allowedHosts = (process.env.ALLOWED_IMAGE_HOSTS || "")
      .split(",")
      .map((host) => host.trim().toLowerCase())
      .filter(Boolean);

    const allowed =
      url.hostname.endsWith(".public.blob.vercel-storage.com") ||
      allowedHosts.includes(url.hostname.toLowerCase());

    if (!allowed) {
      throw new Error(`Image host is not allowed: ${url.hostname}`);
    }

    const response = await fetch(url, {
      signal: AbortSignal.timeout(20000),
      redirect: "error"
    });

    if (!response.ok) {
      throw new Error(`Image download failed: HTTP ${response.status}`);
    }

    const contentLength = Number(response.headers.get("content-length") || 0);

    if (contentLength > 10 * 1024 * 1024) {
      throw new Error("Question image exceeds the 10 MB limit");
    }

    mimeType = (response.headers.get("content-type") || "")
      .split(";")[0]
      .trim()
      .toLowerCase();

    buffer = Buffer.from(await response.arrayBuffer());

    if (buffer.length > 10 * 1024 * 1024) {
      throw new Error("Question image exceeds the 10 MB limit");
    }
  }

  // Support images stored in the local public directory
  else {
    const publicDirectory = path.resolve(process.cwd(), "public");

    const relativePath = image.replace(/^[/\\]+/, "");

    const imagePath = path.resolve(publicDirectory, relativePath);

    if (
      imagePath !== publicDirectory &&
      !imagePath.startsWith(publicDirectory + path.sep)
    ) {
      throw new Error("Invalid local image path");
    }

    buffer = await readFile(imagePath);

    const extension = path.extname(imagePath).toLowerCase();

    const mimeTypes = {
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".webp": "image/webp"
    };

    mimeType = mimeTypes[extension] || "";
  }

  const supportedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!supportedTypes.includes(mimeType)) {
    throw new Error(`Unsupported image MIME type: ${mimeType || "unknown"}`);
  }

  if (!buffer || buffer.length === 0) {
    throw new Error("Question image is empty");
  }

  return {
    inline_data: {
      mime_type: mimeType,
      data: buffer.toString("base64")
    }
  };
};

// Question schema
const questionSchema = new mongoose.Schema({
  id: Number,
  question: String,
  options: [String],
  correctAnswer: String,
  subject: String,
  mockId: Number,
  solution: String,
  image: String,

  // Support different question types
  type: String,
  questionType: String,
  answerType: String
});

const Question = mongoose.model("Question", questionSchema);

// Fetch questions
app.get("/api/mocks/:id", async (req, res) => {
  try {
    const questions = await Question.find({
      mockId: parseInt(req.params.id, 10)
    });

    res.json(questions);
  } catch (err) {
    console.error("Question fetch error:", err);

    res.status(500).json({
      error: "Failed to fetch questions"
    });
  }
});

// AI analysis cache
const analysisCache = new Map();

// AI solution and analysis
app.post("/api/analysis", async (req, res) => {
  try {
    const { questionId, selected } = req.body || {};

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: "Gemini API key is not configured on the server"
      });
    }

    if (!mongoose.isValidObjectId(questionId)) {
      return res.status(400).json({
        error: "Invalid question ID"
      });
    }

    const q = await Question.findById(questionId);

    if (!q) {
      return res.status(404).json({
        error: "Question not found"
      });
    }

    const numerical = isNumericalQuestion(q);

    let answer = null;

    if (selected !== null && selected !== undefined && String(selected).trim() !== "") {
      if (numerical) {
        answer = String(selected).trim();
      } else if (Array.isArray(q.options) && q.options.includes(selected)) {
        answer = selected;
      }
    }

    const cacheKey = `${questionId}:${answer}`;

    if (analysisCache.has(cacheKey)) {
      return res.json({
        analysis: analysisCache.get(cacheKey)
      });
    }

    const correct = answer !== null
      ? checkAnswer(q, answer)
      : false;

    const prompt = `
You are an expert JEE Main and Advanced tutor.

Your task is to solve the question independently and provide a detailed educational explanation.

SUBJECT:
${q.subject}

QUESTION:
${q.question}

QUESTION TYPE:
${numerical ? "Numerical Answer Type" : "Multiple Choice Question"}

OPTIONS:
${numerical ? "Not applicable" : (q.options || []).join(" | ")}

CORRECT ANSWER FROM DATABASE:
${q.correctAnswer}

STORED SOLUTION:
${q.solution || "No stored solution available"}

STUDENT'S ANSWER:
${answer ?? "Not attempted"}

STUDENT ANSWER STATUS:
${answer === null ? "Not attempted" : correct ? "Correct" : "Incorrect"}

IMPORTANT INSTRUCTIONS:

1. If an image is attached, carefully inspect it before solving.
2. Read all labels, values, diagrams, graphs and other visual information.
3. Never invent information that is not present in the question or image.
4. Solve the question independently rather than blindly trusting the stored answer.
5. Explain the mathematical and conceptual steps clearly.
6. For numerical questions, explain the final numerical calculation.
7. If the stored answer appears incorrect, explicitly mention this.
8. Explain why the student's answer is correct or incorrect.

RESPONSE FORMAT:

Solution:
Provide a complete step-by-step solution.

Analysis of Student's Answer:
Explain the student's mistake or why their answer is correct.

Concept to Revise:
Mention the relevant JEE concept or formula.

Use plain text and Unicode mathematical symbols.
Avoid unnecessary Markdown and LaTeX.
`;

    const parts = [
      { text: prompt }
    ];

    // Attach the actual image to the Gemini request
    if (q.image) {
      const image = await imagePart(q.image);
      parts.push(image);
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${AI_MODEL}:generateContent`,
      {
        method: "POST",
        signal: AbortSignal.timeout(60000),

        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY
        },

        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts
            }
          ],

          generationConfig: {
            maxOutputTokens: 8192
          }
        })
      }
    );

    const data = await response.json();

    if (response.status === 429) {
      return res.status(429).json({
        error: "Gemini API rate limit reached. Please wait and try again."
      });
    }

    if (!response.ok) {
      console.error("Gemini API error:", data);

      return res.status(response.status).json({
        error: data.error?.message || "Gemini API request failed"
      });
    }

    const analysis = (data.candidates?.[0]?.content?.parts || [])
      .filter((part) => part.text && !part.thought)
      .map((part) => part.text)
      .join("")
      .trim();

    if (!analysis) {
      console.error("Gemini returned an empty response:", data);

      throw new Error("Gemini returned an empty response");
    }

    // Prevent unbounded cache growth
    if (analysisCache.size >= 500) {
      const firstKey = analysisCache.keys().next().value;
      analysisCache.delete(firstKey);
    }

    analysisCache.set(cacheKey, analysis);

    return res.json({
      analysis
    });

  } catch (err) {
    console.error("AI Analysis Error:", err);

    return res.status(500).json({
      error: err.name === "TimeoutError"
        ? "AI analysis timed out. Please try again."
        : err.message || "Could not generate the analysis"
    });
  }
});

// Start server
if (!process.env.VERCEL) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

export default app;