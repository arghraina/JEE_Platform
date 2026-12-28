import express from "express";
import mongoose from "mongoose";
import cors from "cors";

const app = express();

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/Mocks";
const AI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || "http://localhost:5173"
}));
app.use(express.json());

const questionSchema = new mongoose.Schema({
  id: Number,
  question: String,
  options: [String],
  correctAnswer: String,
  subject: String,
  mockId: Number,
  solution: String
});

const Question = mongoose.model("Question", questionSchema);

app.get("/api/mocks/:id", async (req, res) => {
  try {
    const questions = await Question.find({ mockId: parseInt(req.params.id) });
    res.json(questions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch questions" });
  }
});

// AI solution and analysis for one question
const analysisCache = new Map();

app.post("/api/analysis", async (req, res) => {
  try {
    const { questionId, selected } = req.body || {};

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: "Gemini key is not set on the server" });
    }
    if (!mongoose.isValidObjectId(questionId)) {
      return res.status(400).json({ error: "Invalid question" });
    }

    const q = await Question.findById(questionId);
    if (!q) return res.status(404).json({ error: "Question not found" });

    const answer = q.options.includes(selected) ? selected : null;
    const key = `${questionId}:${answer}`;
    if (analysisCache.has(key)) {
      return res.json({ analysis: analysisCache.get(key) });
    }

    const prompt = `You are a JEE tutor. Solve the question yourself first.
Subject: ${q.subject}
Question: ${q.question}
Options: ${q.options.join(" | ")}
Answer key: ${q.correctAnswer}
Stored solution: ${q.solution || "none"}
Student's answer: ${answer ?? "not attempted"}

Reply with these parts: Solution (step by step), Analysis of the student's answer (likely mistake if wrong), Concept to revise.
If you think the answer key is wrong, say so clearly.
Use plain text with Unicode math symbols. No Markdown, no LaTeX.`;

    console.log(`Asking Gemini for question ${questionId}`);

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${AI_MODEL}:generateContent`,
      {
        method: "POST",
        signal: AbortSignal.timeout(60000),
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 8192 }
        })
      }
    );

    const data = await response.json();
    console.log(`Gemini replied with status ${response.status}`);

    if (response.status === 429) {
      return res.status(429).json({
        error: "Free limit reached. Wait a minute and try again."
      });
    }
    if (!response.ok) {
      throw new Error(data.error?.message || "AI request failed");
    }

    const analysis = (data.candidates?.[0]?.content?.parts || [])
      .filter((part) => part.text && !part.thought)
      .map((part) => part.text)
      .join("");
    if (!analysis) throw new Error("Empty AI response");

    analysisCache.set(key, analysis);
    res.json({ analysis });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: `AI error: ${err.message}` });
  }
});

mongoose.connect(MONGO_URI)
  .then(() => {
    console.log("MongoDB connected successfully");
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch(err => {
    console.error("MongoDB connection error:", err);
    process.exit(1);
  });