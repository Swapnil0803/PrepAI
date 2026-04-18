// routes/interview.js — Updated with RAG
const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const Session = require('../models/Session');
const User = require('../models/User');
const { generateQuestion, generateHint, evaluateAnswer, chat, generateMockInterview, generateResumeQuestions, TOPICS, ROLES } = require('../services/geminiService');
const { queryResume, getResumeContext, isRAGAvailable } = require('../services/ragService');

router.use(protect);

// GET /api/interview/roles
router.get('/roles', (req, res) => {
  res.json({ success: true, roles: ROLES });
});

// GET /api/interview/topics
router.get('/topics', (req, res) => {
  const { role } = req.query;
  const topics = TOPICS[role] || TOPICS['SDE'];
  res.json({ success: true, topics });
});

// POST /api/interview/question — generate a question
router.post('/question', async (req, res) => {
  try {
    const { role, topic, difficulty } = req.body;
    if (!role || !topic || !difficulty) {
      return res.status(400).json({ success: false, message: 'role, topic and difficulty required' });
    }
    const recent = await Session.find({ user: req.user._id })
      .sort({ createdAt: -1 }).limit(5).select('question');
    const previousQuestions = recent.map(s => s.question);
    const result = await generateQuestion({ role, topic, difficulty, previousQuestions });
    const session = await Session.create({
      user: req.user._id, role, topic, difficulty, question: result.question,
    });
    res.json({ success: true, sessionId: session._id, question: result.question, context: result.context, keywords: result.keywords });
  } catch (err) {
    console.error('Question gen error:', err);
    res.status(500).json({ success: false, message: 'Failed to generate question. Check your Gemini API key.' });
  }
});

// POST /api/interview/resume-question — NEW: generate question FROM resume
// WHY: Generic questions test knowledge. Resume questions test YOUR experience.
// Real interviewers ask both. Now PrepAI does too.
router.post('/resume-question', async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('resumeText');
    if (!user.resumeText) {
      return res.status(400).json({ success: false, message: 'Please upload your resume first' });
    }

    // Get project-rich chunks from RAG
    const ragData = await getResumeContext(req.user._id.toString());
    const resumeContext = ragData.success ? ragData.context : user.resumeText.slice(0, 2000);

    // Get recent questions to avoid repeats
    const recent = await Session.find({ user: req.user._id, questionType: 'resume' })
      .sort({ createdAt: -1 }).limit(5).select('question');
    const previousQuestions = recent.map(s => s.question);

    const result = await generateResumeQuestions({ resumeContext, previousQuestions });

    const session = await Session.create({
      user: req.user._id,
      role: req.body.role || 'SDET',
      topic: 'Resume / Project Based',
      difficulty: 'Medium',
      question: result.question,
      questionType: 'resume',
    });

    res.json({
      success: true,
      sessionId: session._id,
      question: result.question,
      projectHint: result.projectHint,
    });
  } catch (err) {
    console.error('Resume question error:', err);
    res.status(500).json({ success: false, message: 'Failed to generate resume question' });
  }
});

// POST /api/interview/hint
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

// POST /api/interview/evaluate — UPDATED with RAG context
router.post('/evaluate', async (req, res) => {
  try {
    const { sessionId, answer, answerMode = 'text' } = req.body;
    if (!answer?.trim()) return res.status(400).json({ success: false, message: 'Answer cannot be empty' });

    const session = await Session.findById(sessionId);
    if (!session) return res.status(404).json({ success: false, message: 'Session not found' });

    const user = await User.findById(req.user._id).select('resumeText');

    // RAG: get the MOST RELEVANT resume chunks for THIS specific question
    // This replaces the old "dump 2000 chars" approach
    // If RAG service is down, falls back to raw resumeText
    let resumeContext = '';
    if (user.resumeText) {
      const ragContext = await queryResume(req.user._id.toString(), session.question);
      resumeContext = ragContext || user.resumeText.slice(0, 2000);
      console.log(`RAG context: ${ragContext ? 'retrieved' : 'fallback to raw text'}`);
    }

    const feedback = await evaluateAnswer({
      question: session.question,
      answer,
      role: session.role,
      topic: session.topic,
      difficulty: session.difficulty,
      resumeText: resumeContext,
    });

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

// POST /api/interview/chat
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
    session.chat.push({ role: 'user', content: message });
    session.chat.push({ role: 'assistant', content: reply });
    await session.save();
    res.json({ success: true, reply });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to get response' });
  }
});

// POST /api/interview/mock
router.post('/mock', async (req, res) => {
  try {
    const { role, difficulty } = req.body;
    if (!role || !difficulty) {
      return res.status(400).json({ success: false, message: 'role and difficulty required' });
    }
    const result = await generateMockInterview({ role, difficulty });
    if (!result?.questions?.length) {
      return res.status(500).json({ success: false, message: 'AI returned no questions' });
    }
    const sessions = [];
    for (const q of result.questions) {
      const session = await Session.create({
        user: req.user._id, role, topic: q.topic, difficulty, question: q.question,
      });
      sessions.push({ sessionId: session._id, topic: q.topic, question: q.question });
    }
    res.json({ success: true, sessions });
  } catch (err) {
    console.error('Mock interview error:', err.message);
    res.status(500).json({ success: false, message: 'Failed to generate mock interview: ' + err.message });
  }
});

// PATCH /api/interview/save/:sessionId
router.patch('/save/:sessionId', async (req, res) => {
  try {
    const session = await Session.findById(req.params.sessionId);
    if (!session) return res.status(404).json({ success: false, message: 'Session not found' });
    session.saved = !session.saved;
    await session.save();
    res.json({ success: true, saved: session.saved });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to update' });
  }
});

// GET /api/interview/rag-status — check if RAG is available
router.get('/rag-status', async (req, res) => {
  const available = await isRAGAvailable();
  const user = await User.findById(req.user._id).select('resumeText');
  res.json({
    ragAvailable: available,
    hasResume: !!user?.resumeText,
  });
});

module.exports = router;
