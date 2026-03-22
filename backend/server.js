require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

connectDB();

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use('/api/auth',      require('./routes/auth'));
app.use('/api/interview', require('./routes/interview'));
app.use('/api/sessions',  require('./routes/sessions'));

app.get('/api/health', (_, res) => res.json({ status: 'PrepAI backend running ✅' }));

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: err.message || 'Server error' });
});

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => console.log(`🚀 PrepAI server on port ${PORT}`));
