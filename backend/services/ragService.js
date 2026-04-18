// services/ragService.js
// ─────────────────────────────────────────────────────────────
// WHY THIS FILE EXISTS:
// Our Node.js backend needs to talk to the Python RAG service.
// This file handles all HTTP calls to the Flask microservice
// running on port 5002. If RAG service is down, it fails
// gracefully — returning empty context so the app still works.
// ─────────────────────────────────────────────────────────────

const RAG_URL = process.env.RAG_SERVICE_URL || 'http://localhost:5002';

// Index a user's resume into ChromaDB
const indexResume = async (userId, resumeText) => {
  try {
    const res = await fetch(`${RAG_URL}/index`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, resumeText }),
    });
    const data = await res.json();
    console.log(`RAG index: ${data.chunksIndexed} chunks for user ${userId}`);
    return data;
  } catch (err) {
    console.error('RAG index error (non-fatal):', err.message);
    return { success: false };
  }
};

// Query relevant resume chunks for a question
const queryResume = async (userId, question) => {
  try {
    const res = await fetch(`${RAG_URL}/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, question, nResults: 3 }),
    });
    const data = await res.json();
    return data.context || '';
  } catch (err) {
    console.error('RAG query error (non-fatal):', err.message);
    return ''; // graceful fallback — app still works without RAG
  }
};

// Get resume context for generating project-based questions
const getResumeContext = async (userId) => {
  try {
    const res = await fetch(`${RAG_URL}/resume-questions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    });
    const data = await res.json();
    return data;
  } catch (err) {
    console.error('RAG resume questions error:', err.message);
    return { success: false, context: '' };
  }
};

// Check if RAG service is running
const isRAGAvailable = async () => {
  try {
    const res = await fetch(`${RAG_URL}/health`);
    return res.ok;
  } catch {
    return false;
  }
};

module.exports = { indexResume, queryResume, getResumeContext, isRAGAvailable };
