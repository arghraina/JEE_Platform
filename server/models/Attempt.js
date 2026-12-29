import mongoose from "mongoose";

const attemptSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "PlatformUser", required: true },
  mockId: { type: Number, required: true },
  total: Number,
  attempted: Number,
  correct: Number,
  incorrect: Number,
  marked: Number,
  score: Number,
  subjectStats: mongoose.Schema.Types.Mixed,
  review: [{ _id: false, id: String, selected: mongoose.Schema.Types.Mixed, marked: Boolean }],
  completedAt: { type: Date, default: Date.now }
});

// Ek user, ek test, ek hi attempt
attemptSchema.index({ userId: 1, mockId: 1 }, { unique: true });

export default mongoose.model("Attempt", attemptSchema);