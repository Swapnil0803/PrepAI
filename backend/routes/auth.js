// routes/auth.js — Updated with RAG indexing
const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const pdfParse = require('pdf-parse');
const multer = require('multer');
const { indexResume } = require('../services/ragService');

const storage = multer.memoryStorage();
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

const signToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE });

// Register
router.post('/register',
  [body('name').trim().notEmpty(), body('email').isEmail(), body('password').isLength({ min: 6 })],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ success: false, message: errors.array()[0].msg });
    try {
      const { name, email, password, targetRole } = req.body;
      if (await User.findOne({ email })) return res.status(400).json({ success: false, message: 'Email already registered' });
      const user = await User.create({ name, email, password, targetRole });
      const token = signToken(user._id);
      res.status(201).json({ success: true, token, user: { id: user._id, name: user.name, email: user.email, targetRole: user.targetRole } });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
  }
);

// Login
router.post('/login',
  [body('email').isEmail(), body('password').notEmpty()],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ success: false, message: errors.array()[0].msg });
    try {
      const { email, password } = req.body;
      const user = await User.findOne({ email });
      if (!user || !(await user.matchPassword(password))) {
        return res.status(401).json({ success: false, message: 'Invalid email or password' });
      }
      const token = signToken(user._id);
      res.json({ success: true, token, user: { id: user._id, name: user.name, email: user.email, targetRole: user.targetRole, hasResume: !!user.resumeText } });
    } catch (err) { res.status(500).json({ success: false, message: err.message }); }
  }
);

// Get current user
router.get('/me', protect, async (req, res) => {
  const user = await User.findById(req.user._id).select('-password');
  res.json({ success: true, user });
});

// Upload resume PDF
// WHY RAG HERE: When user uploads resume, we do two things:
// 1. Save raw text to MongoDB (existing — for fallback)
// 2. Index chunks into ChromaDB via RAG service (NEW)
// Both happen together so feedback is always best quality
router.post('/resume', protect, upload.single('resume'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });

    const data = await pdfParse(req.file.buffer);
    const text = data.text.slice(0, 8000); // increased from 2000

    // Save to MongoDB as before
    await User.findByIdAndUpdate(req.user._id, { resumeText: text });

    // NEW: Index into ChromaDB via RAG service
    // This runs async — don't wait for it to respond to user
    indexResume(req.user._id.toString(), text)
      .then(result => {
        if (result.success) {
          console.log(`RAG indexed ${result.chunksIndexed} chunks for ${req.user._id}`);
        }
      })
      .catch(err => console.error('RAG index failed (non-fatal):', err.message));

    res.json({
      success: true,
      message: 'Resume uploaded and indexed',
      preview: text.slice(0, 200),
      ragEnabled: true
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to parse PDF' });
  }
});

// Update target role
router.patch('/role', protect, async (req, res) => {
  const { targetRole } = req.body;
  await User.findByIdAndUpdate(req.user._id, { targetRole });
  res.json({ success: true, message: 'Role updated' });
});

module.exports = router;
