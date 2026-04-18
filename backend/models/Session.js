const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
  role:    { type: String, enum: ['user', 'assistant'] },
  content: { type: String },
}, { _id: false });

const SessionSchema = new mongoose.Schema({
  user:       { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  role:       { type: String, required: true },
  topic:      { type: String, required: true },
  difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },

  // NEW: track whether question is topic-based or resume-based
  questionType: { type: String, enum: ['topic', 'resume'], default: 'topic' },

  question:   { type: String, required: true },
  userAnswer: { type: String, default: '' },
  answerMode: { type: String, enum: ['text', 'voice'], default: 'text' },

  feedback: {
    score:        { type: Number, min: 0, max: 10, default: 0 },
    strengths:    [String],
    improvements: [String],
    modelAnswer:  { type: String, default: '' },
    followUpQ:    { type: String, default: '' },
    keywords:     [String],
  },

  chat:      [MessageSchema],
  saved:     { type: Boolean, default: false },
  completed: { type: Boolean, default: false },

}, { timestamps: true });

module.exports = mongoose.model('Session', SessionSchema);
