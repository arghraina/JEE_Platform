import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import MicrosoftStrategy from "passport-microsoft";

import User from "../models/User.js";

const saveUser = async ({
  provider,
  providerId,
  name,
  email,
  picture
}) => {
  if (!email) {
    throw new Error("Your account did not provide an email address.");
  }

  const user = await User.findOneAndUpdate(
    {
      provider,
      providerId
    },
    {
      $set: {
        name: name || email,
        email: email.toLowerCase(),
        picture: picture || ""
      }
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true
    }
  );

  return user;
};

// Google login
if (
  process.env.GOOGLE_CLIENT_ID &&
  process.env.GOOGLE_CLIENT_SECRET
) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: process.env.GOOGLE_CALLBACK_URL
      },

      async (accessToken, refreshToken, profile, done) => {
        try {
          const emailData = profile.emails?.[0];

          if (profile._json?.email_verified !== true) {
            return done(
              new Error("Google email is not verified.")
            );
          }

          const user = await saveUser({
            provider: "google",
            providerId: profile.id,
            name: profile.displayName,
            email: emailData?.value,
            picture: profile.photos?.[0]?.value
          });

          done(null, user);
        } catch (error) {
          done(error);
        }
      }
    )
  );
}

// Microsoft login
if (
  process.env.MICROSOFT_CLIENT_ID &&
  process.env.MICROSOFT_CLIENT_SECRET
) {
  passport.use(
    new MicrosoftStrategy(
      {
        clientID: process.env.MICROSOFT_CLIENT_ID,
        clientSecret: process.env.MICROSOFT_CLIENT_SECRET,
        callbackURL: process.env.MICROSOFT_CALLBACK_URL,
        scope: ["user.read"],
        tenant: "common"
      },

      async (accessToken, refreshToken, profile, done) => {
        try {
          const email =
            profile._json?.mail ||
            profile._json?.userPrincipalName ||
            profile.emails?.[0]?.value;

          const user = await saveUser({
            provider: "microsoft",
            providerId: profile.id,
            name: profile.displayName,
            email,
            picture: ""
          });

          done(null, user);
        } catch (error) {
          done(error);
        }
      }
    )
  );
}

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error);
  }
});

export default passport;