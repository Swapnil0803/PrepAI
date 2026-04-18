import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';

const ScoreRing = ({ score }) => {
  const color = score >= 8 ? 'var(--green)' : score >= 6 ? 'var(--yellow)' : 'var(--red)';
  const label = score >= 8 ? 'Excellent' : score >= 6 ? 'Good' : score >= 4 ? 'Average' : 'Needs Work';
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ width: 100, height: 100, borderRadius: '50%', border: `6px solid ${color}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', margin: '0 auto 8px', background: `rgba(${score>=8?'34,197,94':score>=6?'245,158,11':'239,68,68'},0.1)` }}>
        <span style={{ fontSize: 28, fontWeight: 800, color }}>{score}</span>
        <span style={{ fontSize: 10, color: 'var(--text2)' }}>/ 10</span>
      </div>
      <span style={{ fontSize: 13, fontWeight: 600, color }}>{label}</span>
    </div>
  );
};

export default function InterviewPage() {
  const navigate = useNavigate();
  const config = JSON.parse(localStorage.getItem('prepai_config') || '{}');

  const [phase, setPhase]             = useState('loading');
  const [sessionId, setSessionId]     = useState(null);
  const [question, setQuestion]       = useState('');
  const [currentTopic, setCurrentTopic] = useState('');
  const [answer, setAnswer]           = useState('');
  const [hint, setHint]               = useState('');
  const [hintLoading, setHintLoading] = useState(false);
  const [feedback, setFeedback]       = useState(null);
  const [answerMode, setAnswerMode]   = useState('text');
  const [recording, setRecording]     = useState(false);
  const [chat, setChat]               = useState([]);
  const [chatMsg, setChatMsg]         = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [showModel, setShowModel]     = useState(false);

  // Mock state — now sessions are pre-created by backend
  const [mockSessions, setMockSessions] = useState([]); // [{sessionId, topic, question}]
  const [mockIndex, setMockIndex]       = useState(0);
  const [isMock, setIsMock]             = useState(false);

  const chatEndRef    = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    if (config.mock) {
      setIsMock(true);
      startMock();
    } else {
      generateQuestion();
    }
  }, []);

  useEffect(() => {
  if (config.mock) {
    setIsMock(true);
    startMock();
  } else if (config.mode === 'resume') {
    generateResumeQuestion();
  } else {
    generateQuestion();
  }
}, []);

  // ── Single question mode ─────────────────────────────────────
  const generateQuestion = async (cfg = config) => {
    setPhase('loading');
    resetQuestionState();
    try {
      const { data } = await api.post('/interview/question', {
        role: cfg.role, topic: cfg.topic, difficulty: cfg.difficulty,
      });
      setSessionId(data.sessionId);
      setQuestion(data.question);
      setCurrentTopic(cfg.topic);
      setPhase('question');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate question');
      navigate('/');
    }
  };

  // ── Resume question mode ──────────────────────────────────────
  const generateResumeQuestion = async () => {
    setPhase('loading');
    resetQuestionState();
    try {
      const { data } = await api.post('/interview/resume-question', {
        role: config.role,
      });
      setSessionId(data.sessionId);
      setQuestion(data.question);
      setCurrentTopic(data.projectHint || 'Resume / Project Based');
      setPhase('question');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate resume question');
      navigate('/');
    }
  };

  // ── Mock mode — backend creates ALL sessions in one call ─────
  // FIX: No second API call. Backend returns [{sessionId, topic, question}]
  const startMock = async () => {
    setPhase('loading');
    try {
      const { data } = await api.post('/interview/mock', {
        role: config.role,
        difficulty: config.difficulty,
      });

      if (!data.sessions?.length) {
        toast.error('Mock interview returned no questions');
        navigate('/');
        return;
      }

      setMockSessions(data.sessions);
      setMockIndex(0);
      // Load the first question directly — no extra API call
      loadMockQuestion(data.sessions, 0);
    } catch (err) {
      console.error('Mock error:', err);
      toast.error(err.response?.data?.message || 'Failed to start mock interview');
      navigate('/');
    }
  };

  const loadMockQuestion = (sessions, index) => {
    resetQuestionState();
    const s = sessions[index];
    setSessionId(s.sessionId);
    setQuestion(s.question);
    setCurrentTopic(s.topic);
    setPhase('question');
  };

  const resetQuestionState = () => {
    setAnswer('');
    setHint('');
    setFeedback(null);
    setChat([]);
    setShowModel(false);
    setAnswerMode('text');
    if (recording) { recognitionRef.current?.stop(); setRecording(false); }
  };

  // ── Hint ─────────────────────────────────────────────────────
  const getHint = async () => {
    setHintLoading(true);
    try {
      const { data } = await api.post('/interview/hint', { sessionId });
      setHint(data.hint);
    } catch { toast.error('Failed to get hint'); }
    finally { setHintLoading(false); }
  };

  // ── Evaluate ─────────────────────────────────────────────────
  const submitAnswer = async () => {
    if (!answer.trim()) return toast.error('Please provide an answer first');
    setPhase('evaluating');
    try {
      const { data } = await api.post('/interview/evaluate', { sessionId, answer, answerMode });
      setFeedback(data.feedback);
      setPhase('feedback');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Evaluation failed');
      setPhase('answering');
    }
  };

  // ── Chat ─────────────────────────────────────────────────────
  const sendChat = async () => {
    if (!chatMsg.trim() || chatLoading) return;
    const msg = chatMsg;
    setChatMsg('');
    setChat(c => [...c, { role: 'user', content: msg }]);
    setChatLoading(true);
    try {
      const { data } = await api.post('/interview/chat', { sessionId, message: msg });
      setChat(c => [...c, { role: 'assistant', content: data.reply }]);
    } catch { toast.error('Failed to get response'); }
    finally { setChatLoading(false); }
  };

  // ── Voice ────────────────────────────────────────────────────
  const toggleVoice = () => {
    if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      return toast.error('Voice not supported. Please use Chrome.');
    }
    if (recording) {
      recognitionRef.current?.stop();
      setRecording(false);
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const r = new SR();
    r.continuous = true;
    r.interimResults = true;
    r.lang = 'en-IN';
    r.onresult = (e) => {
      const transcript = Array.from(e.results).map(r => r[0].transcript).join(' ');
      setAnswer(transcript);
    };
    r.onerror = () => { setRecording(false); toast.error('Voice error. Try again.'); };
    r.onend = () => setRecording(false);
    recognitionRef.current = r;
    r.start();
    setRecording(true);
    setAnswerMode('voice');
    toast.success('🎙 Listening... speak your answer');
  };

  // ── Next mock question ───────────────────────────────────────
  const nextMockQuestion = () => {
    const next = mockIndex + 1;
    if (next >= mockSessions.length) {
      navigate('/history');
      return;
    }
    setMockIndex(next);
    loadMockQuestion(mockSessions, next);
  };

  // ── Save question ────────────────────────────────────────────
  const saveQuestion = async () => {
    try {
      const { data } = await api.patch(`/interview/save/${sessionId}`);
      toast.success(data.saved ? '🔖 Saved to question bank' : 'Removed from saved');
    } catch { toast.error('Failed to save'); }
  };

  // ── Loading screen ───────────────────────────────────────────
  if (phase === 'loading') return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', gap: 14 }}>
      <div className="spinner" style={{ width: 44, height: 44 }} />
      <p style={{ color: 'var(--text2)', fontWeight: 600 }}>
        {isMock ? `Generating 5-question mock interview...` : 'AI is crafting your question...'}
      </p>
      <p style={{ color: 'var(--text3)', fontSize: 13 }}>
        {isMock ? 'This may take a few seconds' : `${config.role} · ${config.topic} · ${config.difficulty}`}
      </p>
    </div>
  );

  // ── Evaluating screen ────────────────────────────────────────
  if (phase === 'evaluating') return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', gap: 14 }}>
      <div className="spinner" style={{ width: 44, height: 44 }} />
      <p style={{ color: 'var(--text2)', fontWeight: 600 }}>Evaluating your answer...</p>
      <p style={{ color: 'var(--text3)', fontSize: 13 }}>Checking strengths, gaps, and your resume context</p>
    </div>
  );

  // ── Main interview UI ────────────────────────────────────────
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      {/* Nav */}
      <nav style={{ borderBottom: '1px solid var(--border)', padding: '0 24px', height: 54, display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg2)', position: 'sticky', top: 0, zIndex: 100 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button onClick={() => navigate('/')} className="btn btn-ghost btn-sm">← Back</button>
          <div style={{ width: 1, height: 18, background: 'var(--border)' }} />
          <span className="badge badge-blue">{config.role}</span>
          {currentTopic && <span className="badge badge-purple">{currentTopic}</span>}
          <span className="badge" style={{ background: 'var(--bg3)', color: 'var(--text2)' }}>{config.difficulty}</span>
          {isMock && (
            <span className="badge badge-yellow">
              Mock {mockIndex + 1}/{mockSessions.length}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {phase === 'feedback' && (
            <button onClick={saveQuestion} className="btn btn-ghost btn-sm">🔖 Save</button>
          )}
          <button onClick={() => navigate('/history')} className="btn btn-ghost btn-sm">History</button>
        </div>
      </nav>

      {/* Mock progress bar */}
      {isMock && mockSessions.length > 0 && (
        <div style={{ height: 3, background: 'var(--bg3)' }}>
          <div style={{ height: '100%', background: 'linear-gradient(90deg,var(--accent),var(--accent2))', width: `${((mockIndex + (phase === 'feedback' ? 1 : 0)) / mockSessions.length) * 100}%`, transition: 'width 0.4s ease' }} />
        </div>
      )}

      <div style={{ maxWidth: 820, margin: '0 auto', padding: '28px 24px' }}>

        {/* Question card */}
        <div className="card fade-up" style={{ marginBottom: 20, borderColor: phase === 'feedback' ? 'var(--border)' : 'rgba(79,142,247,0.5)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: 1.2 }}>Interview Question</span>
            {(phase === 'question' || phase === 'answering') && !hint && (
              <button onClick={getHint} disabled={hintLoading} className="btn btn-ghost btn-sm" style={{ fontSize: 12 }}>
                {hintLoading ? <><div className="spinner" style={{ width: 14, height: 14 }} /> Getting hint...</> : '💡 Get a Hint'}
              </button>
            )}
          </div>
          <p style={{ fontSize: 17, fontWeight: 500, lineHeight: 1.75, color: 'var(--text)' }}>{question}</p>
          {hint && (
            <div style={{ marginTop: 14, padding: '12px 14px', background: 'rgba(245,158,11,0.07)', borderRadius: 10, border: '1px solid rgba(245,158,11,0.25)' }}>
              <p style={{ fontSize: 13, color: 'var(--yellow)', margin: 0 }}>💡 <strong>Hint:</strong> {hint}</p>
            </div>
          )}
        </div>

        {/* Answer section */}
        {(phase === 'question' || phase === 'answering') && (
          <div className="card fade-up" style={{ marginBottom: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text2)', textTransform: 'uppercase', letterSpacing: 1 }}>Your Answer</span>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {recording && <span style={{ fontSize: 12, color: 'var(--red)', animation: 'pulse 1.5s infinite' }}>● REC</span>}
                <button onClick={toggleVoice} className={`btn btn-sm ${recording ? 'btn-danger recording-pulse' : 'btn-secondary'}`}>
                  {recording ? '⏹ Stop' : '🎙 Voice Input'}
                </button>
              </div>
            </div>
            <textarea
              value={answer}
              onChange={e => { setAnswer(e.target.value); setAnswerMode('text'); setPhase('answering'); }}
              placeholder="Type your answer here, or click Voice Input to speak..."
              rows={6}
              style={{ width: '100%', padding: '14px', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 10, color: 'var(--text)', fontFamily: 'var(--font)', fontSize: 14, lineHeight: 1.65, resize: 'vertical', outline: 'none' }}
            />
            <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
              <button onClick={submitAnswer} disabled={!answer.trim()} className="btn btn-primary" style={{ flex: 1 }}>
                Submit Answer →
              </button>
              {!isMock && (
                <button onClick={() => generateQuestion()} className="btn btn-secondary btn-sm">↻ New Question</button>
              )}
            </div>
          </div>
        )}

        {/* Feedback section */}
        {phase === 'feedback' && feedback && (
          <div className="fade-up">

            {/* Score row */}
            <div className="card" style={{ marginBottom: 14, display: 'flex', gap: 24, alignItems: 'flex-start' }}>
              <ScoreRing score={feedback.score} />
              <div style={{ flex: 1 }}>
                <p style={{ fontSize: 14, color: 'var(--text2)', marginBottom: 10, fontStyle: 'italic' }}>{feedback.encouragement}</p>
                {feedback.resumeTie && (
                  <div style={{ padding: '10px 14px', background: 'rgba(79,142,247,0.07)', borderRadius: 10, border: '1px solid rgba(79,142,247,0.2)', marginBottom: 10 }}>
                    <p style={{ fontSize: 13, color: 'var(--accent)', margin: 0 }}>🎯 <strong>Resume insight:</strong> {feedback.resumeTie}</p>
                  </div>
                )}
                {feedback.missingKeywords?.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                    <span style={{ fontSize: 12, color: 'var(--text3)' }}>Missing keywords:</span>
                    {feedback.missingKeywords.map(k => (
                      <span key={k} className="badge badge-red" style={{ fontSize: 11 }}>{k}</span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Strengths + Improvements */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
              <div className="card" style={{ borderColor: 'rgba(34,197,94,0.25)' }}>
                <h4 style={{ fontSize: 12, fontWeight: 700, color: 'var(--green)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 1 }}>✅ Strengths</h4>
                {feedback.strengths?.map((s, i) => (
                  <div key={i} style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 8, paddingLeft: 10, borderLeft: '2px solid var(--green)', lineHeight: 1.5 }}>{s}</div>
                ))}
              </div>
              <div className="card" style={{ borderColor: 'rgba(245,158,11,0.25)' }}>
                <h4 style={{ fontSize: 12, fontWeight: 700, color: 'var(--yellow)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 1 }}>📈 To Improve</h4>
                {feedback.improvements?.map((s, i) => (
                  <div key={i} style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 8, paddingLeft: 10, borderLeft: '2px solid var(--yellow)', lineHeight: 1.5 }}>{s}</div>
                ))}
              </div>
            </div>

            {/* Model answer */}
            <div className="card" style={{ marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <h4 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text2)' }}>📖 Model Answer</h4>
                <button onClick={() => setShowModel(!showModel)} className="btn btn-ghost btn-sm">
                  {showModel ? 'Hide' : 'Reveal'}
                </button>
              </div>
              {showModel
                ? <p style={{ fontSize: 14, lineHeight: 1.7, color: 'var(--text2)', padding: '12px 14px', background: 'var(--bg3)', borderRadius: 10, margin: 0 }}>{feedback.modelAnswer}</p>
                : <p style={{ fontSize: 13, color: 'var(--text3)', fontStyle: 'italic', margin: 0 }}>Review your answer first, then reveal the model answer</p>
              }
            </div>

            {/* Follow-up */}
            {feedback.followUpQuestion && (
              <div className="card" style={{ marginBottom: 14, borderColor: 'rgba(124,92,252,0.3)' }}>
                <h4 style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent2)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>🔍 Follow-up Question</h4>
                <p style={{ fontSize: 14, color: 'var(--text)', margin: 0 }}>{feedback.followUpQuestion}</p>
              </div>
            )}

            {/* Chat */}
            <div className="card" style={{ marginBottom: 18 }}>
              <h4 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text2)', marginBottom: 14 }}>💬 Ask the AI Coach</h4>
              {chat.length > 0 && (
                <div style={{ marginBottom: 14, maxHeight: 260, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {chat.map((m, i) => (
                    <div key={i} style={{
                      padding: '10px 14px', borderRadius: 12,
                      background: m.role === 'user' ? 'rgba(79,142,247,0.1)' : 'var(--bg3)',
                      alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                      maxWidth: '82%', fontSize: 13, lineHeight: 1.6,
                      color: m.role === 'user' ? 'var(--accent)' : 'var(--text2)',
                    }}>{m.content}</div>
                  ))}
                  {chatLoading && <div style={{ alignSelf: 'flex-start', padding: '8px 14px' }}><div className="spinner" style={{ width: 16, height: 16 }} /></div>}
                  <div ref={chatEndRef} />
                </div>
              )}
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  value={chatMsg}
                  onChange={e => setChatMsg(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendChat()}
                  placeholder="e.g. Can you explain this in more detail? / What if the scale is 10x?"
                  style={{ flex: 1, padding: '10px 14px', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 10, color: 'var(--text)', fontFamily: 'var(--font)', fontSize: 13, outline: 'none' }}
                />
                <button onClick={sendChat} disabled={chatLoading || !chatMsg.trim()} className="btn btn-primary btn-sm">Send</button>
              </div>
            </div>

            {/* Next actions */}
            <div style={{ display: 'flex', gap: 10 }}>
              {isMock ? (
                <button onClick={nextMockQuestion} className="btn btn-primary" style={{ flex: 1 }}>
                  {mockIndex + 1 < mockSessions.length
                    ? `Next Question (${mockIndex + 2}/${mockSessions.length}) →`
                    : '🏁 Finish Mock Interview'}
                </button>
              ) : config.mode === 'resume' ? (
                <button onClick={generateResumeQuestion} className="btn btn-primary" style={{ flex: 1 }}>
                  Next Resume Question {'->'}
                </button>
                ) :(
                <button onClick={() => generateQuestion()} className="btn btn-primary" style={{ flex: 1 }}>
                  Next Question →
                </button>
              )}
              <button onClick={() => navigate('/')} className="btn btn-secondary">Change Settings</button>
              <button onClick={() => navigate('/dashboard')} className="btn btn-secondary">📊 Dashboard</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
