// server.js
import express from "express";
import mongoose from "mongoose";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());

// connect MongoDB
mongoose.connect("mongodb://127.0.0.1:27017/Mocks", {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

// schema
const questionSchema = new mongoose.Schema({
  id: Number,
  question: String,
  options: [String],
  correctAnswer: String,
  subject: String,
  mockId: Number
});

const Question = mongoose.model("Question", questionSchema);

// API to fetch questions by mockId
app.get("/api/mocks/:id", async (req, res) => {
  try {
    const mockId = parseInt(req.params.id);
    const questions = await Question.find({ mockId });
    res.json(questions);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch questions" });
  }
});

app.listen(5000, () => console.log("Server running on port 5000"));
