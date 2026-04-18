// services/geminiService.js — FIXED + EXPANDED ROLES
// Uses direct fetch to Gemini v1beta API — works with any SDK version

// Core Gemini call using fetch directly (bypasses SDK version issues)
const callGemini = async (prompt, retries = 2, delayMs = 6000) => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${process.env.GEMINI_API_KEY}`;
  
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 2048 },
        }),
      });

      if (!res.ok) {
        const errBody = await res.text();
        // 429 rate limit — retry
        if (res.status === 429 && i < retries) {
          console.log('Rate limited — retrying in ' + (delayMs/1000) + 's (attempt ' + (i+1) + '/' + retries + ')');
          await new Promise(r => setTimeout(r, delayMs));
          continue;
        }
        throw new Error('[' + res.status + '] ' + errBody.slice(0, 300));
      }

      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return text.replace(/^\`\`\`json\s*/i, '').replace(/^\`\`\`\s*/i, '').replace(/\s*\`\`\`$/i, '').trim();
    } catch (err) {
      if (i === retries) throw err;
      console.log('Gemini error, retrying...', err.message);
      await new Promise(r => setTimeout(r, delayMs));
    }
  }
};

// ── All roles + their topics ──────────────────────────────────
const ROLES = [
  { id: 'SDET',           label: 'SDET',                icon: '🧪', category: 'Engineering' },
  { id: 'SDE',            label: 'SDE / Backend',       icon: '⚙️', category: 'Engineering' },
  { id: 'Full Stack',     label: 'Full Stack',          icon: '🌐', category: 'Engineering' },
  { id: 'Frontend',       label: 'Frontend Developer',  icon: '🎨', category: 'Engineering' },
  { id: 'Data Engineer',  label: 'Data Engineer',       icon: '📊', category: 'Engineering' },
  { id: 'DevOps',         label: 'DevOps Engineer',     icon: '🚀', category: 'Engineering' },
  { id: 'Campus',         label: 'Campus Placement',    icon: '🎓', category: 'Student' },
  { id: 'DSA',            label: 'DSA & Problem Solving', icon: '🧩', category: 'Student' },
  { id: 'System Design',  label: 'System Design',       icon: '🏗️', category: 'Advanced' },
  { id: 'HR',             label: 'HR & Behavioural',    icon: '🤝', category: 'Soft Skills' },
];

const TOPICS = {
  SDET: [
    'Selenium WebDriver & POM', 'Playwright & TypeScript', 'REST API Testing',
    'TestNG & JUnit', 'Test Framework Design', 'BDD & Cucumber',
    'Performance Testing', 'Mobile Testing & Appium', 'Test Strategy & Planning',
    'Defect Lifecycle', 'Manual vs Automation', 'Cross Browser Testing',
  ],
  SDE: [
    'System Design', 'Data Structures & Algorithms', 'OOP Principles',
    'REST API Design', 'Database Design', 'Caching Strategies',
    'Microservices', 'Design Patterns', 'Code Quality & Review',
    'SOLID Principles', 'Concurrency & Threads', 'Security Basics',
  ],
  'Full Stack': [
    'React & State Management', 'Node.js & Express', 'MongoDB & Aggregation',
    'JWT & Auth Flows', 'REST API Design', 'Frontend Performance',
    'React Hooks & Context', 'Database Design', 'TypeScript',
    'Testing Full Stack Apps', 'System Design for Web', 'Deployment Basics',
  ],
  Frontend: [
    'React Fundamentals', 'React Hooks (useState, useEffect, useMemo)',
    'State Management (Redux/Context)', 'CSS & Responsive Design',
    'JavaScript ES6+', 'TypeScript', 'Performance Optimisation',
    'Accessibility (a11y)', 'Testing React Components', 'Browser APIs',
    'Web Security (XSS, CSRF)', 'Build Tools (Webpack, Vite)',
  ],
  'Data Engineer': [
    'SQL & Query Optimisation', 'Python for Data Engineering', 'ETL Pipelines',
    'Apache Spark Basics', 'Data Warehousing', 'Apache Kafka',
    'Database Design & Normalisation', 'Cloud Data Platforms (AWS/GCP)',
    'Data Modelling', 'Batch vs Stream Processing', 'Airflow & Orchestration',
    'NoSQL Databases',
  ],
  DevOps: [
    'Docker & Containers', 'Kubernetes Basics', 'CI/CD Pipelines',
    'Linux & Shell Scripting', 'Terraform & IaC', 'AWS/GCP/Azure Fundamentals',
    'Monitoring & Alerting', 'Git & Branching Strategies',
    'Nginx & Load Balancing', 'Security & Secrets Management',
    'Jenkins & GitHub Actions', 'Networking Basics',
  ],
  Campus: [
    'OOP Concepts', 'Data Structures (Arrays, LinkedList, Trees)',
    'Algorithms (Sorting, Searching)', 'DBMS & SQL',
    'Operating System Concepts', 'Computer Networks',
    'Java / Python Basics', 'Project Discussion',
    'Aptitude & Logical Reasoning', 'HR Questions',
    'Puzzles & Brain Teasers', 'Resume Based Questions',
  ],
  DSA: [
    'Arrays & Strings', 'Linked Lists', 'Stacks & Queues',
    'Trees & Binary Search Trees', 'Graphs & BFS/DFS',
    'Dynamic Programming', 'Recursion & Backtracking',
    'Sorting & Searching', 'Hashing', 'Greedy Algorithms',
    'Heap & Priority Queue', 'Bit Manipulation',
  ],
  'System Design': [
    'URL Shortener Design', 'Rate Limiter Design', 'Chat System Design',
    'Load Balancing & Caching', 'Database Sharding & Partitioning',
    'CAP Theorem', 'Consistent Hashing', 'Message Queues',
    'Microservices Architecture', 'API Gateway Design',
    'CDN & Edge Computing', 'Design Twitter / Instagram Feed',
  ],
  HR: [
    'Tell Me About Yourself', 'Strengths & Weaknesses',
    'Why This Company?', 'Where Do You See Yourself in 5 Years?',
    'Conflict Resolution', 'Leadership & Teamwork',
    'Handling Failure & Mistakes', 'Salary & Notice Period',
    'Work Under Pressure', 'Career Goals & Motivation',
    'Situational Questions (STAR Method)', 'Culture Fit Questions',
  ],
};

// ── 1. Generate a single question ────────────────────────────
const generateQuestion = async ({ role, topic, difficulty, previousQuestions = [] }) => {
  const avoidList = previousQuestions.slice(-5).join(' | ');

  const prompt = `You are an expert technical interviewer for a ${role} interview.

Generate ONE interview question:
- Role: ${role}
- Topic: ${topic}  
- Difficulty: ${difficulty}
- Do NOT repeat these recent questions: ${avoidList || 'none'}

Difficulty guide:
- Easy: conceptual/definition, "what is X", "explain Y"
- Medium: scenario-based, "how would you", "what happens when"
- Hard: deep design, trade-offs, complex debugging, "design a system"

Return ONLY this JSON (no markdown fences):
{"question":"full question text","context":"1-2 sentence tip on what a strong answer includes (shown after they answer)","keywords":["kw1","kw2","kw3","kw4","kw5"]}`;

  let text = await callGemini(prompt);
  // Strip any markdown fences Gemini adds
  text = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();
  return JSON.parse(text);
};

// ── 2. Hint ──────────────────────────────────────────────────
const generateHint = async ({ question, role, topic }) => {
  const prompt = `You are a helpful ${role} interview coach. The candidate is stuck on:

"${question}" (Topic: ${topic})

Give a 2-3 sentence hint pointing them in the right direction WITHOUT giving the full answer. Be encouraging. Plain text only.`;

  return await callGemini(prompt);
};

// ── 3. Evaluate answer ───────────────────────────────────────
const evaluateAnswer = async ({ question, answer, role, topic, difficulty, resumeText = '' }) => {
  const resumeContext = resumeText
    ? `\nCandidate resume/background (use this for personalised feedback):\n${resumeText.slice(0, 2000)}\n`
    : '';

  const prompt = `You are a senior ${role} interviewer evaluating a candidate's answer.
${resumeContext}
Question (${difficulty} - ${topic}): "${question}"
Candidate's Answer: "${answer}"

Return ONLY this JSON (no markdown fences, no extra text):
{"score":7,"scoreLabel":"Good","strengths":["point 1","point 2","point 3"],"improvements":["missing 1","missing 2","missing 3"],"resumeTie":"one sentence tying their resume to this topic if resume provided, else empty string","modelAnswer":"complete ideal answer in 150-200 words","followUpQuestion":"one deeper follow-up question","missingKeywords":["kw1","kw2","kw3"],"encouragement":"one encouraging sentence matching their score"}`;

  let text = await callGemini(prompt);
  text = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();
  return JSON.parse(text);
};

// ── 4. Follow-up chat ────────────────────────────────────────
const chat = async ({ question, originalAnswer, feedback, chatHistory, newMessage, role }) => {
  const history = chatHistory
    .map(m => `${m.role === 'user' ? 'Candidate' : 'Coach'}: ${m.content}`)
    .join('\n');

  const prompt = `You are a friendly ${role} interview coach.

Context:
- Question: "${question}"
- Candidate answered (score ${feedback?.score}/10): "${originalAnswer?.slice(0, 300)}"
- Model answer summary: "${feedback?.modelAnswer?.slice(0, 200)}"

Previous chat:\n${history}

Candidate asks: "${newMessage}"

Reply helpfully, specifically, encouragingly. Max 150 words. Plain text.`;

  return await callGemini(prompt);
};

// ── 5. Generate mock interview (5 questions) ─────────────────
// FIX: Returns full question objects with text so frontend
// doesn't need a second API call to generate each question
const generateMockInterview = async ({ role, difficulty }) => {
  const allTopics = TOPICS[role] || TOPICS['SDE'];
  const selected = [...allTopics].sort(() => 0.5 - Math.random()).slice(0, 5);

  const prompt = `You are conducting a full ${role} technical interview.

Generate exactly 5 interview questions covering these topics: ${selected.join(', ')}
Difficulty: ${difficulty}

Make them flow like a real interview — start broad, get progressively deeper.

Return ONLY this JSON (no markdown fences):
{"questions":[{"topic":"topic name","question":"full question text"},{"topic":"topic name","question":"full question text"},{"topic":"topic name","question":"full question text"},{"topic":"topic name","question":"full question text"},{"topic":"topic name","question":"full question text"}]}`;

  let text = await callGemini(prompt);
  text = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '').trim();
  return JSON.parse(text);
};


// -- 6. Generate question FROM resume (NEW with RAG) ----------
// WHY: Real interviews include "tell me about your projects"
// This generates questions specifically about the candidate's
// actual experience retrieved via RAG
const generateResumeQuestions = async ({ resumeContext, previousQuestions = [] }) => {
  const avoidList = previousQuestions.slice(-5).join(' | ');

  const prompt = `You are an experienced technical interviewer.

Based on this candidate's resume/experience:
${resumeContext}

Generate ONE specific interview question about their ACTUAL projects or experience.
The question should:
- Reference a specific project, tool, or achievement from their background
- Ask them to explain their approach, decisions, or challenges
- Be the kind of question a real interviewer would ask
- NOT repeat these recent questions: ${avoidList || 'none'}

Examples of good resume-based questions:
- "Walk me through the architecture of your PDF Comparison Engine"
- "How did you handle test data management in your Selenium framework?"
- "What was the biggest technical challenge in building your Playwright chatbot?"

Return ONLY this JSON (no markdown fences):
{"question":"full question text","projectHint":"which project/skill this is about in 3-4 words"}`;

  let text = await callGemini(prompt);
  text = text.replace(/^`+json\s*/i, '').replace(/^`+\s*/i, '').replace(/\s*`+$/i, '').trim();
  return JSON.parse(text);
};

module.exports = { generateQuestion, generateHint, evaluateAnswer, chat, generateMockInterview, generateResumeQuestions, TOPICS, ROLES };
