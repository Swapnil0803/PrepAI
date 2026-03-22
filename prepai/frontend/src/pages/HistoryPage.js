import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import toast from 'react-hot-toast';

export function HistoryPage() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ role: '', difficulty: '', saved: false });

  useEffect(() => { fetchSessions(); }, [filter]);

  const fetchSessions = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filter.role) params.append('role', filter.role);
      if (filter.difficulty) params.append('difficulty', filter.difficulty);
      if (filter.saved) params.append('saved', 'true');
      const { data } = await api.get(`/sessions?${params}`);
      setSessions(data.sessions);
    } catch { toast.error('Failed to load history'); }
    finally { setLoading(false); }
  };

  const deleteSession = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Delete this session?')) return;
    await api.delete(`/sessions/${id}`);
    setSessions(s => s.filter(x => x._id !== id));
    toast.success('Deleted');
  };

  const scoreColor = (s) => s >= 8 ? 'var(--green)' : s >= 6 ? 'var(--yellow)' : 'var(--red)';

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <nav style={{ borderBottom: '1px solid var(--border)', padding: '0 32px', height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg2)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button onClick={() => navigate('/')} className="btn btn-ghost btn-sm">← Back</button>
          <span style={{ fontWeight: 700, color: 'var(--text)' }}>Session History</span>
        </div>
        <button onClick={() => navigate('/dashboard')} className="btn btn-ghost btn-sm">📊 Dashboard</button>
      </nav>

      <div style={{ maxWidth: 800, margin: '0 auto', padding: '32px 24px' }}>
        {/* Filters */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 24, flexWrap: 'wrap' }}>
          {['', 'SDET', 'SDE', 'Full Stack'].map(r => (
            <button key={r} onClick={() => setFilter(f => ({ ...f, role: r }))}
              className={`btn btn-sm ${filter.role === r ? 'btn-primary' : 'btn-secondary'}`}>
              {r || 'All Roles'}
            </button>
          ))}
          <div style={{ width: 1, background: 'var(--border)', margin: '0 4px' }} />
          {['', 'Easy', 'Medium', 'Hard'].map(d => (
            <button key={d} onClick={() => setFilter(f => ({ ...f, difficulty: d }))}
              className={`btn btn-sm ${filter.difficulty === d ? 'btn-primary' : 'btn-secondary'}`}>
              {d || 'All Levels'}
            </button>
          ))}
          <button onClick={() => setFilter(f => ({ ...f, saved: !f.saved }))}
            className={`btn btn-sm ${filter.saved ? 'btn-primary' : 'btn-secondary'}`}>
            🔖 Saved Only
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 60 }}><div className="spinner" style={{ margin: '0 auto' }} /></div>
        ) : sessions.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 60 }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>📭</div>
            <p style={{ color: 'var(--text2)' }}>No sessions found</p>
            <button onClick={() => navigate('/')} className="btn btn-primary" style={{ marginTop: 16 }}>Start Practicing</button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {sessions.map(s => (
              <div key={s._id} onClick={() => navigate(`/session/${s._id}`)}
                className="card" style={{ cursor: 'pointer', padding: '16px 20px', transition: 'all 0.2s' }}
                onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                      <span className="badge badge-blue">{s.role}</span>
                      <span className="badge badge-purple">{s.topic}</span>
                      <span className="badge" style={{ background: 'var(--bg3)', color: 'var(--text2)' }}>{s.difficulty}</span>
                      {s.saved && <span className="badge badge-yellow">🔖</span>}
                      {s.answerMode === 'voice' && <span className="badge" style={{ background: 'rgba(34,197,94,0.1)', color: 'var(--green)' }}>🎙 Voice</span>}
                    </div>
                    <p style={{ fontSize: 13, color: 'var(--text2)', lineHeight: 1.5 }}>{s.question?.slice(0, 100)}...</p>
                    <p style={{ fontSize: 11, color: 'var(--text3)', marginTop: 6 }}>{new Date(s.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8, marginLeft: 16 }}>
                    <div style={{ fontSize: 22, fontWeight: 800, color: scoreColor(s.feedback?.score) }}>{s.feedback?.score}/10</div>
                    <button onClick={(e) => deleteSession(s._id, e)} className="btn btn-ghost btn-sm" style={{ color: 'var(--text3)', fontSize: 16, padding: '2px 8px' }}>×</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default HistoryPage;

export function SessionDetailPage() {
  const navigate = useNavigate();
  const id = window.location.pathname.split('/').pop();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const scoreColor = (s) => s >= 8 ? 'var(--green)' : s >= 6 ? 'var(--yellow)' : 'var(--red)';

  useEffect(() => {
    api.get(`/sessions/${id}`).then(r => { setSession(r.data.session); setLoading(false); }).catch(() => navigate('/history'));
  }, []);

  if (loading) return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}><div className="spinner" style={{ width: 36, height: 36 }} /></div>;
  if (!session) return null;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <nav style={{ borderBottom: '1px solid var(--border)', padding: '0 32px', height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg2)' }}>
        <button onClick={() => navigate('/history')} className="btn btn-ghost btn-sm">← History</button>
        <div style={{ display: 'flex', gap: 8 }}>
          <span className="badge badge-blue">{session.role}</span>
          <span className="badge badge-purple">{session.topic}</span>
        </div>
      </nav>

      <div style={{ maxWidth: 760, margin: '0 auto', padding: '32px 24px' }}>
        <div className="card fade-up" style={{ marginBottom: 16 }}>
          <p style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>Question</p>
          <p style={{ fontSize: 16, lineHeight: 1.7 }}>{session.question}</p>
        </div>

        <div className="card fade-up" style={{ marginBottom: 16 }}>
          <p style={{ fontSize: 11, color: 'var(--text2)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>
            Your Answer {session.answerMode === 'voice' && '(🎙 Voice)'}
          </p>
          <p style={{ fontSize: 14, lineHeight: 1.7, color: 'var(--text2)' }}>{session.userAnswer || 'No answer recorded'}</p>
        </div>

        {session.feedback && (
          <div className="card fade-up" style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 16 }}>
              <div style={{ fontSize: 36, fontWeight: 800, color: scoreColor(session.feedback.score) }}>{session.feedback.score}/10</div>
              <div>
                <p style={{ fontSize: 13, fontWeight: 700 }}>Strengths</p>
                {session.feedback.strengths?.map((s, i) => <p key={i} style={{ fontSize: 12, color: 'var(--green)', marginTop: 3 }}>✓ {s}</p>)}
              </div>
            </div>
            <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--yellow)', marginBottom: 6 }}>Areas to improve</p>
            {session.feedback.improvements?.map((s, i) => <p key={i} style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 4 }}>• {s}</p>)}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={() => navigate('/')} className="btn btn-primary">Practice Again</button>
          <button onClick={() => navigate('/history')} className="btn btn-secondary">Back to History</button>
        </div>
      </div>
    </div>
  );
}
