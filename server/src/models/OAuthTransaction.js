import mongoose from "mongoose";

const oauthTransactionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    kind: {
      type: String,
      enum: [
        "oauth_state",
        "google_link_challenge",
        "google_pending_registration",
        "google_id_token_replay",
      ],
      required: true,
      index: true,
    },
    nonce: { type: String, default: "" },
    codeVerifier: { type: String, default: "" },
    csrfToken: { type: String, default: "" },
    clientBindHash: { type: String, default: "" },
    mode: {
      type: String,
      enum: ["signin", "signup", "link"],
      default: "signin",
    },
    userId: { type: String, default: null },
    googleSub: { type: String, default: "" },
    email: { type: String, default: "", lowercase: true, trim: true },
    name: { type: String, default: "" },
    picture: { type: String, default: "" },
    expiresAt: { type: Date, required: true, index: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const OAuthTransaction =
  mongoose.models.OAuthTransaction ||
  mongoose.model("OAuthTransaction", oauthTransactionSchema);
