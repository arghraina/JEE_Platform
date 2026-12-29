import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import { readFile } from "node:fs/promises";
import path from "node:path";
import session from "express-session";
import passport from "./server/config/passport.js";
import authRoutes from "./server/routes/authRoutes.js";
import attemptRoutes from "./server/routes/attemptRoutes.js";

const app = express();

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/Mocks";
const AI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || "http://localhost:5173"
}));

app.use(express.json({ limit: "2mb" }));

// Authentication session
app.use(
  session({
    secret: process.env.SESSION_SECRET || "local-development-only-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 10 * 60 * 1000
    }
  })
);

app.use(passport.initialize());
app.use(passport.session());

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

// Authentication routes
app.use("/api/auth", authRoutes);
app.use("/api/attempts", attemptRoutes);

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

// Detect image-based MCQ options
const isImageOption = (option) => {
  if (typeof option !== "string") return false;

  const value = option.trim();

  return (
    /^data:image\/(?:jpeg|png|webp);base64,/i.test(value) ||
    /^https:\/\//i.test(value) ||
    /\.(?:jpe?g|png|webp)(?:[?#].*)?$/i.test(value)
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

// Load question or option image for Gemini
const imagePart = async (image) => {
  if (!image || typeof image !== "string") {
    throw new Error("Image path is missing");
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
      throw new Error("Image exceeds the 10 MB limit");
    }

    mimeType = (response.headers.get("content-type") || "")
      .split(";")[0]
      .trim()
      .toLowerCase();

    buffer = Buffer.from(await response.arrayBuffer());

    if (buffer.length > 10 * 1024 * 1024) {
      throw new Error("Image exceeds the 10 MB limit");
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
    throw new Error("Image is empty");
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

    // Convert an option value into a readable option label for Gemini
    const describeOption = (value) => {
      if (value === null || value === undefined) {
        return "Not attempted";
      }

      const optionIndex = (q.options || []).findIndex(
        (option) => String(option) === String(value)
      );

      if (optionIndex === -1) {
        return String(value);
      }

      const letter = String.fromCharCode(65 + optionIndex);

      return isImageOption(q.options[optionIndex])
        ? `Option ${letter} (image-based option)`
        : `Option ${letter}: ${q.options[optionIndex]}`;
    };

    // Prepare readable option descriptions
    const optionDescriptions = numerical
      ? "Not applicable"
      : (q.options || []).map((option, index) => {
          const letter = String.fromCharCode(65 + index);

          if (isImageOption(option)) {
            return `Option ${letter}: Image-based option. Its actual image is attached separately.`;
          }

          return `Option ${letter}: ${option}`;
        }).join("\n");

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
${optionDescriptions}

CORRECT ANSWER FROM DATABASE:
${describeOption(q.correctAnswer)}

STORED SOLUTION:
${q.solution || "No stored solution available"}

STUDENT'S ANSWER:
${describeOption(answer)}

STUDENT ANSWER STATUS:
${answer === null ? "Not attempted" : correct ? "Correct" : "Incorrect"}

IMPORTANT INSTRUCTIONS:

1. Carefully inspect the question and every attached image before solving.
2. The attached images may include the question diagram as well as individual MCQ option images.
3. Each option image is explicitly labelled with its corresponding option letter (A, B, C, or D).
4. Carefully compare image-based options wherever necessary.
5. Read all labels, values, diagrams, graphs and other visual information.
6. Never invent information that is not present in the question or images.
7. Solve the question independently rather than blindly trusting the stored answer.
8. Explain the mathematical and conceptual steps clearly.
9. For numerical questions, explain the final numerical calculation.
10. If the stored answer appears incorrect, explicitly mention this.
11. Explain why the student's answer is correct or incorrect.
12. Do not treat image URLs or image paths as the actual option content. Inspect the attached images instead.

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

    // Attach the question image
    if (q.image) {
      parts.push({
        text: "Question diagram/image:"
      });

      const questionImage = await imagePart(q.image);

      parts.push(questionImage);
    }

    // Attach every image-based MCQ option separately
    if (!numerical && Array.isArray(q.options)) {
      for (let index = 0; index < q.options.length; index++) {
        const option = q.options[index];

        if (!isImageOption(option)) {
          continue;
        }

        const letter = String.fromCharCode(65 + index);

        parts.push({
          text: `Image for MCQ Option ${letter}:`
        });

        const optionImage = await imagePart(option);

        parts.push(optionImage);
      }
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