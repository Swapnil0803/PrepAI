// models/Session.js
// Every time a user completes a question + gets feedback = one Session
// This powers the history page and dashboard analytics

const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
  role:    { type: String, enum: ['user', 'assistant'] },
  content: { type: String },
}, { _id: false });

const SessionSchema = new mongoose.Schema({
  user:       { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  role:       { type: String, required: true }, // open string — supports all roles
  topic:      { type: String, required: true },
  difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },

  question:   { type: String, required: true },
  userAnswer: { type: String, default: '' },
  answerMode: { type: String, enum: ['text', 'voice'], default: 'text' },

  // AI feedback breakdown
  feedback: {
    score:        { type: Number, min: 1, max: 10, default: 0 },
    strengths:    [String],
    improvements: [String],
    modelAnswer:  { type: String, default: '' },
    followUpQ:    { type: String, default: '' },
    keywords:     [String], // keywords the answer was missing
  },

  // Follow-up chat messages after initial feedback
  chat: [MessageSchema],

  // Was this question saved to question bank?
  saved:     { type: Boolean, default: false },
  completed: { type: Boolean, default: false },

}, { timestamps: true });

module.exports = mongoose.model('Session', SessionSchema);
