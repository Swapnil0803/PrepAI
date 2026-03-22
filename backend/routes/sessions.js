// routes/sessions.js — History, analytics, question bank

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const Session = require('../models/Session');

router.use(protect);

// GET /api/sessions — all sessions with filters
router.get('/', async (req, res) => {
  try {
    const { role, topic, difficulty, saved, limit = 20, page = 1 } = req.query;
    const filter = { user: req.user._id, completed: true };
    if (role) filter.role = role;
    if (topic) filter.topic = topic;
    if (difficulty) filter.difficulty = difficulty;
    if (saved === 'true') filter.saved = true;

    const sessions = await Session.find(filter)
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit));

    const total = await Session.countDocuments(filter);
    res.json({ success: true, sessions, total, pages: Math.ceil(total / limit) });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// GET /api/sessions/dashboard — analytics for dashboard
router.get('/dashboard', async (req, res) => {
  try {
    const userId = req.user._id;

    // Overall stats
    const allSessions = await Session.find({ user: userId, completed: true });
    const totalSessions = allSessions.length;
    const avgScore = totalSessions
      ? (allSessions.reduce((a, s) => a + (s.feedback?.score || 0), 0) / totalSessions).toFixed(1)
      : 0;

    // Score by role
    const roleBreakdown = await Session.aggregate([
      { $match: { user: userId, completed: true } },
      { $group: { _id: '$role', avgScore: { $avg: '$feedback.score' }, count: { $sum: 1 } } },
    ]);

    // Score by difficulty
    const difficultyBreakdown = await Session.aggregate([
      { $match: { user: userId, completed: true } },
      { $group: { _id: '$difficulty', avgScore: { $avg: '$feedback.score' }, count: { $sum: 1 } } },
    ]);

    // Score trend — last 10 sessions
    const recentSessions = await Session.find({ user: userId, completed: true })
      .sort({ createdAt: -1 }).limit(10).select('feedback.score topic role createdAt');
    const trend = recentSessions.reverse().map((s, i) => ({
      index: i + 1,
      score: s.feedback?.score || 0,
      topic: s.topic,
      role: s.role,
      date: s.createdAt,
    }));

    // Weak topics — topics with avg score below 6
    const topicScores = await Session.aggregate([
      { $match: { user: userId, completed: true } },
      { $group: { _id: '$topic', avgScore: { $avg: '$feedback.score' }, count: { $sum: 1 } } },
      { $sort: { avgScore: 1 } },
    ]);
    const weakTopics = topicScores.filter(t => t.avgScore < 6).slice(0, 3);
    const strongTopics = topicScores.filter(t => t.avgScore >= 8).slice(0, 3);

    // Score distribution
    const distribution = { '1-3': 0, '4-5': 0, '6-7': 0, '8-9': 0, '10': 0 };
    allSessions.forEach(s => {
      const score = s.feedback?.score || 0;
      if (score <= 3) distribution['1-3']++;
      else if (score <= 5) distribution['4-5']++;
      else if (score <= 7) distribution['6-7']++;
      else if (score <= 9) distribution['8-9']++;
      else distribution['10']++;
    });

    // Sessions this week
    const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 7);
    const thisWeek = allSessions.filter(s => new Date(s.createdAt) > weekAgo).length;

    res.json({
      success: true,
      stats: { totalSessions, avgScore: Number(avgScore), thisWeek, savedCount: allSessions.filter(s => s.saved).length },
      roleBreakdown, difficultyBreakdown, trend, weakTopics, strongTopics, distribution,
    });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// GET /api/sessions/:id — single session detail
router.get('/:id', async (req, res) => {
  try {
    const session = await Session.findOne({ _id: req.params.id, user: req.user._id });
    if (!session) return res.status(404).json({ success: false, message: 'Session not found' });
    res.json({ success: true, session });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// DELETE /api/sessions/:id
router.delete('/:id', async (req, res) => {
  try {
    await Session.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    res.json({ success: true, message: 'Session deleted' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
