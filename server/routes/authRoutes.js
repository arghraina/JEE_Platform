import express from "express";
import jwt from "jsonwebtoken";
import passport from "../config/passport.js";

const router = express.Router();

const CLIENT_URL =
  process.env.CLIENT_URL || "http://localhost:5173";

const createLoginToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured.");
  }

  return jwt.sign(
    {
      id: user._id.toString(),
      email: user.email,
      name: user.name
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "7d"
    }
  );
};

const handleOAuthCallback = (provider) => (req, res, next) => {
  passport.authenticate(
    provider,
    { session: false },
    (error, user, info) => {
      if (error || !user) {
        // Sirf terminal mein asli wajah print hogi
        console.error(`${provider} authentication failed:`, {
          error: error?.message,
          code: error?.code || error?.oauthError?.statusCode,
          details: error?.oauthError?.data?.toString(),
          info: info?.message || info,
          googleError: req.query.error
        });

        return res.redirect(
          `${CLIENT_URL}/?authError=login_failed`
        );
      }

      try {
        const token = createLoginToken(user);

        // Token is placed in the URL fragment, not sent to the server.
        return res.redirect(
          `${CLIENT_URL}/auth/callback#token=${encodeURIComponent(token)}`
        );
      } catch (err) {
        next(err);
      }
    }
  )(req, res, next);
};

// Google
router.get(
  "/google",
  (req, res, next) => {
    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(503).json({
        error: "Google login is not configured yet."
      });
    }

    next();
  },
  passport.authenticate("google", {
    scope: ["profile", "email"],
    state: true
  })
);

router.get(
  "/google/callback",
  handleOAuthCallback("google")
);

// Microsoft
router.get(
  "/microsoft",
  (req, res, next) => {
    if (!process.env.MICROSOFT_CLIENT_ID) {
      return res.status(503).json({
        error: "Microsoft login is not configured yet."
      });
    }

    next();
  },
  passport.authenticate("microsoft", {
    state: true
  })
);

router.get(
  "/microsoft/callback",
  handleOAuthCallback("microsoft")
);

export default router;