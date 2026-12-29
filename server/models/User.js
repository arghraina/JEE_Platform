import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true
    },

    provider: {
      type: String,
      required: true,
      enum: ["google", "microsoft"]
    },

    providerId: {
      type: String,
      required: true
    },

    picture: {
      type: String,
      default: ""
    }
  },
  {
    timestamps: true
  }
);

userSchema.index(
  { provider: 1, providerId: 1 },
  { unique: true }
);

const User = mongoose.model("PlatformUser", userSchema);

export default User;