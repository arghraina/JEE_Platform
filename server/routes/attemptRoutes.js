import express from "express";
import mongoose from "mongoose";
import requireAuth from "../middleware/requireAuth.js";
import Attempt from "../models/Attempt.js";

const router = express.Router();
router.use(requireAuth);

const fail = (res, err) => {
  console.error("Attempt error:", err);
  res.status(500).json({ error: "Could not process test history" });
};

router.get("/", async (req, res) => {
  try {
    res.json(await Attempt.find({ userId: req.user.id }).select("-review").sort({ completedAt: -1 }));
  } catch (err) {
    fail(res, err);
  }
});

router.get("/:mockId", async (req, res) => {
  try {
    const attempt = await Attempt.findOne({
      userId: req.user.id,
      mockId: Number(req.params.mockId) || 0
    }).lean();

    if (!attempt) return res.status(404).json({ error: "Attempt not found" });

    const questions = await mongoose.model("Question")
      .find({ _id: { $in: attempt.review.map((r) => r.id) } })
      .lean();
    const byId = new Map(questions.map((q) => [String(q._id), q]));

    attempt.review = attempt.review.map((r) => ({ ...byId.get(r.id), ...r }));
    res.json(attempt);
  } catch (err) {
    fail(res, err);
  }
});

router.post("/", async (req, res) => {
  try {
    const b = req.body || {};

    await Attempt.create({
      userId: req.user.id,
      mockId: Number(b.mockId),
      total: b.total,
      attempted: b.attempted,
      correct: b.correct,
      incorrect: b.incorrect,
      marked: b.marked,
      score: b.score,
      subjectStats: b.subjectStats,
      review: (b.review || []).filter((r) => mongoose.isValidObjectId(r.id)),
      completedAt: b.completedAt
    });

    res.status(201).json({ saved: true });
  } catch (err) {
    // Pehle se saved hai: pehla attempt hi rahega
    if (err.code === 11000) return res.json({ saved: false });
    fail(res, err);
  }
});

export default router;