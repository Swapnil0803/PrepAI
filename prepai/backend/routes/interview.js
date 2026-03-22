// routes/interview.js — Core interview engine

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const Session = require('../models/Session');
const User = require('../models/User');
const { generateQuestion, generateHint, evaluateAnswer, chat, generateMockInterview, TOPICS, ROLES } = require('../services/geminiService');

router.use(protect);

// GET /api/interview/roles — get all available roles
router.get('/roles', (req, res) => {
  res.json({ success: true, roles: ROLES });
});

// GET /api/interview/topics — get topics for a role
router.get('/topics', (req, res) => {
  const { role } = req.query;
  const topics = TOPICS[role] || TOPICS['SDE'];
  res.json({ success: true, topics });
});

// POST /api/interview/question — generate a new question
router.post('/question', async (req, res) => {
  try {
    const { role, topic, difficulty } = req.body;
    if (!role || !topic || !difficulty) {
      return res.status(400).json({ success: false, message: 'role, topic and difficulty required' });
    }

    // Get last 5 questions to avoid repeats
    const recent = await Session.find({ user: req.user._id })
      .sort({ createdAt: -1 }).limit(5).select('question');
    const previousQuestions = recent.map(s => s.question);

    const result = await generateQuestion({ role, topic, difficulty, previousQuestions });

    // Create a session record immediately (answer filled later)
    const session = await Session.create({
      user: req.user._id,
      role, topic, difficulty,
      question: result.question,
    });

    res.json({ success: true, sessionId: session._id, question: result.question, context: result.context, keywords: result.keywords });
  } catch (err) {
    console.error('Question gen error:', err);
    res.status(500).json({ success: false, message: 'Failed to generate question. Check your Gemini API key.' });
  }
});

// POST /api/interview/hint — get a hint for current question
router.post('/hint', async (req, res) => {
  try {
    const { sessionId } = req.body;
    const session = await Session.findById(sessionId);
    if (!session) return res.status(404).json({ success: false, message: 'Session not found' });

    const hint = await generateHint({ question: session.question, role: session.role, topic: session.topic });
    res.json({ success: true, hint });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to generate hint' });
  }
});

// POST /api/interview/evaluate — submit answer and get AI feedback
router.post('/evaluate', async (req, res) => {
  try {
    const { sessionId, answer, answerMode = 'text' } = req.body;
    if (!answer?.trim()) return res.status(400).json({ success: false, message: 'Answer cannot be empty' });

    const session = await Session.findById(sessionId);
    if (!session) return res.status(404).json({ success: false, message: 'Session not found' });

    // Get user's resume text for contextual feedback
    const user = await User.findById(req.user._id).select('resumeText');

    const feedback = await evaluateAnswer({
      question: session.question,
      answer,
      role: session.role,
      topic: session.topic,
      difficulty: session.difficulty,
      resumeText: user.resumeText || '',
    });

    // Save answer + feedback to session
    session.userAnswer = answer;
    session.answerMode = answerMode;
    session.completed = true;
    session.feedback = {
      score: feedback.score,
      strengths: feedback.strengths || [],
      improvements: feedback.improvements || [],
      modelAnswer: feedback.modelAnswer || '',
      followUpQ: feedback.followUpQuestion || '',
      keywords: feedback.missingKeywords || [],
    };
    await session.save();

    // Update user stats
    const allSessions = await Session.find({ user: req.user._id, completed: true });
    const avg = allSessions.reduce((a, s) => a + (s.feedback?.score || 0), 0) / allSessions.length;
    await User.findByIdAndUpdate(req.user._id, {
      totalSessions: allSessions.length,
      averageScore: Math.round(avg * 10) / 10,
    });

    res.json({ success: true, feedback: { ...feedback, sessionId: session._id } });
  } catch (err) {
    console.error('Evaluate error:', err);
    res.status(500).json({ success: false, message: 'Failed to evaluate answer' });
  }
});

// POST /api/interview/chat — follow-up chat after feedback
router.post('/chat', async (req, res) => {
  try {
    const { sessionId, message } = req.body;
    if (!message?.trim()) return res.status(400).json({ success: false, message: 'Message required' });

    const session = await Session.findById(sessionId);
    if (!session) return res.status(404).json({ success: false, message: 'Session not found' });

    const reply = await chat({
      question: session.question,
      originalAnswer: session.userAnswer,
      feedback: session.feedback,
      chatHistory: session.chat,
      newMessage: message,
      role: session.role,
    });

    // Save chat messages
    session.chat.push({ role: 'user', content: message });
    session.chat.push({ role: 'assistant', content: reply });
    await session.save();

    res.json({ success: true, reply });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to get response' });
  }
});

// POST /api/interview/mock — generate full 5-question mock interview
// FIX: Creates all 5 sessions in DB here so frontend just receives sessionId + question
// No second API call needed — this was causing the "Failed to start mock interview" error
router.post('/mock', async (req, res) => {
  try {
    const { role, difficulty } = req.body;
    if (!role || !difficulty) {
      return res.status(400).json({ success: false, message: 'role and difficulty required' });
    }

    // Generate all 5 questions from Gemini in one call
    const result = await generateMockInterview({ role, difficulty });
    if (!result?.questions?.length) {
      return res.status(500).json({ success: false, message: 'AI returned no questions' });
    }

    // Create a Session in MongoDB for each question so answers can be saved
    const sessions = [];
    for (const q of result.questions) {
      const session = await Session.create({
        user: req.user._id,
        role,
        topic: q.topic,
        difficulty,
        question: q.question,
      });
      sessions.push({
        sessionId: session._id,
        topic: q.topic,
        question: q.question,
      });
    }

    res.json({ success: true, sessions });
  } catch (err) {
    console.error('Mock interview error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to generate mock interview: ' + err.message });
  }
});

// PATCH /api/interview/save/:sessionId — save to question bank
router.patch('/save/:sessionId', async (req, res) => {
  try {
    const session = await Session.findOneAndUpdate(
      { _id: req.params.sessionId, user: req.user._id },
      { saved: !((await Session.findById(req.params.sessionId))?.saved) },
      { new: true }
    );
    res.json({ success: true, saved: session.saved });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to update' });
  }
});

module.exports = router;
