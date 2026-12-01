// models/User.js
// Defines the shape of a "User" document stored in MongoDB.

const mongoose = require('mongoose');

// A schema describes the fields a document has, their types,
// and any validation rules that apply to them.
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required']
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,       // No two users can share the same email.
      lowercase: true,    // Converts "Test@Example.com" -> "test@example.com".
      trim: true          // Removes leading/trailing spaces.
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      select: false        // Excludes password from query results by default.
    },

    // --- Email verification (six-digit OTP) ---
    // Accounts created before verification existed have no value here and are
    // treated as NOT verified; they can verify through "resend OTP".
    isEmailVerified: {
      type: Boolean,
      default: false
    },
    emailOtpHash: {
      type: String,
      select: false         // Only the hash is stored, never the OTP itself.
    },
    emailOtpExpires: {
      type: Date
    },
    emailOtpAttempts: {
      type: Number,
      default: 0            // Incorrect attempts for the current OTP.
    },
    emailOtpLastSentAt: {
      type: Date            // Used for the resend cooldown.
    },

    // --- Password reset (single-use link token) ---
    passwordResetTokenHash: {
      type: String,
      select: false         // Only the SHA-256 hash is stored, never the token itself.
    },
    passwordResetExpires: {
      type: Date
    },
    passwordResetLastSentAt: {
      type: Date            // Used for the per-account request cooldown.
    },

    // Set when the password changes (reset). Login tokens issued before this
    // moment are rejected by authMiddleware, which ends all older sessions.
    passwordChangedAt: {
      type: Date
    }
  },
  {
    timestamps: true       // Automatically adds and manages createdAt and updatedAt.
  }
);

// Compile the schema into a model. Mongoose will store these documents
// in a MongoDB collection called "users" (it lowercases and pluralizes "User").
const User = mongoose.model('User', userSchema);

module.exports = User;
