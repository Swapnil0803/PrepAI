import { useCallback, useEffect, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const DIFF_INFO = {
  Easy:   { color: 'var(--green)',  icon: '🟢', desc: 'Concepts & definitions' },
  Medium: { color: 'var(--yellow)', icon: '🟡', desc: 'Scenario-based questions' },
  Hard:   { color: 'var(--red)',    icon: '🔴', desc: 'Deep design & tradeoffs' },
};
const CATEGORIES = ['Engineering', 'Student', 'Advanced', 'Soft Skills'];
const CAT_COLORS = {
  Engineering:   { bg: 'rgba(79,142,247,0.1)',  border: 'rgba(79,142,247,0.3)',  text: 'var(--accent)' },
  Student:       { bg: 'rgba(34,197,94,0.1)',   border: 'rgba(34,197,94,0.3)',   text: 'var(--green)' },
  Advanced:      { bg: 'rgba(124,92,252,0.1)',  border: 'rgba(124,92,252,0.3)',  text: 'var(--accent2)' },
  'Soft Skills': { bg: 'rgba(245,158,11,0.1)',  border: 'rgba(245,158,11,0.3)',  text: 'var(--yellow)' },
};

export default function HomePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [allRoles, setAllRoles]           = useState([]);
  const [topics, setTopics]               = useState([]);
  const [config, setConfig]               = useState({ role: user?.targetRole || 'SDET', topic: '', difficulty: 'Medium' });
  const [loading, setLoading]             = useState(false);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [hasResume, setHasResume]         = useState(false);
  const [ragAvailable, setRagAvailable]   = useState(false);
  const [stats, setStats]                 = useState(null);
  const [rolesLoading, setRolesLoading]   = useState(true);

  useEffect(() => { fetchRoles(); fetchStats(); checkRAG(); }, []);
  useEffect(() => { if (config.role) fetchTopics(config.role); }, [config.role]);

  const checkRAG = async () => {
    try {
      const { data } = await api.get('/interview/rag-status');
      setRagAvailable(data.ragAvailable);
      setHasResume(data.hasResume);
    } catch { setHasResume(false); }
  };

  const fetchRoles = async () => {
    try {
      const { data } = await api.get('/interview/roles');
      setAllRoles(data.roles);
    } catch {
      setAllRoles([
        { id: 'SDET', label: 'SDET', icon: '🧪', category: 'Engineering' },
        { id: 'SDE', label: 'SDE / Backend', icon: '⚙️', category: 'Engineering' },
        { id: 'Full Stack', label: 'Full Stack', icon: '🌐', category: 'Engineering' },
        { id: 'Frontend', label: 'Frontend Dev', icon: '🎨', category: 'Engineering' },
        { id: 'Data Engineer', label: 'Data Engineer', icon: '📊', category: 'Engineering' },
        { id: 'DevOps', label: 'DevOps', icon: '🚀', category: 'Engineering' },
        { id: 'Campus', label: 'Campus Placement', icon: '🎓', category: 'Student' },
        { id: 'DSA', label: 'DSA & Coding', icon: '🧩', category: 'Student' },
        { id: 'System Design', label: 'System Design', icon: '🏗️', category: 'Advanced' },
        { id: 'HR', label: 'HR & Behavioural', icon: '🤝', category: 'Soft Skills' },
      ]);
    } finally { setRolesLoading(false); }
  };

  const fetchTopics = async (role) => {
    try {
      const { data } = await api.get(`/interview/topics?role=${encodeURIComponent(role)}`);
      setTopics(data.topics);
      setConfig(c => ({ ...c, topic: data.topics[0] || '' }));
    } catch { toast.error('Failed to load topics'); }
  };

  const fetchStats = async () => {
    try { const { data } = await api.get('/sessions/dashboard'); setStats(data.stats); } catch {}
  };

  const onDrop = useCallback(async (files) => {
    const file = files[0]; if (!file) return;
    setUploadLoading(true);
    const fd = new FormData(); fd.append('resume', file);
    try {
      const { data } = await api.post('/auth/resume', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setHasResume(true);
      if (data.ragEnabled) {
        toast.success('Resume uploaded and indexed for smart feedback! 🎯');
      } else {
        toast.success('Resume uploaded!');
      }
      // Re-check RAG status after upload
      setTimeout(checkRAG, 2000);
    } catch { toast.error('Upload failed. PDF only, max 5MB.'); }
    finally { setUploadLoading(false); }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept: { 'application/pdf': ['.pdf'] }, maxFiles: 1,
  });

  const startInterview = () => {
    if (!config.topic) return toast.error('Please select a topic');
    localStorage.setItem('prepai_config', JSON.stringify({ ...config, mock: false, mode: 'topic' }));
    navigate('/interview');
  };

  const startMock = () => {
    setLoading(true);
    localStorage.setItem('prepai_config', JSON.stringify({ ...config, mock: true, mode: 'topic' }));
    navigate('/interview');
  };

  const startResumeInterview = () => {
    if (!hasResume) return toast.error('Please upload your resume first');
    localStorage.setItem('prepai_config', JSON.stringify({ ...config, mock: false, mode: 'resume' }));
    navigate('/interview');
  };

  const grouped = CATEGORIES.reduce((acc, cat) => {
    acc[cat] = allRoles.filter(r => r.category === cat);
    return acc;
  }, {});

  const selectedRole = allRoles.find(r => r.id === config.role);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <div style={{ position: 'fixed', top: 0, left: '50%', transform: 'translateX(-50%)', width: 900, height: 500, background: 'radial-gradient(ellipse, rgba(79,142,247,0.05) 0%, transparent 70%)', pointerEvents: 'none', zIndex: 0 }} />

      {/* Nav */}
      <nav style={{ position: 'sticky', top: 0, zIndex: 100, borderBottom: '1px solid var(--border)', padding: '0 32px', height: 58, display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(10,14,26,0.92)', backdropFilter: 'blur(12px)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 32, height: 32, background: 'linear-gradient(135deg, var(--accent), var(--accent2))', borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>🎯</div>
          <span style={{ fontWeight: 800, fontSize: 18, background: 'linear-gradient(135deg, var(--accent), var(--accent2))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>PrepAI</span>
          {ragAvailable && hasResume && (
            <span className="badge badge-green" style={{ fontSize: 10 }}>⚡ RAG Active</span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button onClick={() => navigate('/dashboard')} className="btn btn-ghost btn-sm">📊 Dashboard</button>
          <button onClick={() => navigate('/history')} className="btn btn-ghost btn-sm">📋 History</button>
          <div style={{ width: 1, height: 18, background: 'var(--border)', margin: '0 4px' }} />
          <span style={{ fontSize: 13, color: 'var(--text2)', marginRight: 4 }}>{user?.name?.split(' ')[0]}</span>
          <button onClick={logout} className="btn btn-ghost btn-sm" style={{ color: 'var(--text3)' }}>Logout</button>
        </div>
      </nav>

      <div style={{ maxWidth: 960, margin: '0 auto', padding: '36px 24px', position: 'relative', zIndex: 1 }}>

        {/* Stats */}
        {stats?.totalSessions > 0 && (
          <div className="fade-up" style={{ display: 'flex', gap: 12, marginBottom: 32 }}>
            {[
              { label: 'Sessions', value: stats.totalSessions, icon: '✅', color: 'var(--accent)' },
              { label: 'Avg Score', value: `${stats.avgScore}/10`, icon: '⭐', color: 'var(--yellow)' },
              { label: 'This Week', value: stats.thisWeek, icon: '🔥', color: 'var(--green)' },
              { label: 'Saved', value: stats.savedCount, icon: '🔖', color: 'var(--accent2)' },
            ].map(s => (
              <div key={s.label} className="card" style={{ flex: 1, padding: '14px 16px', textAlign: 'center' }}>
                <div style={{ fontSize: 18, marginBottom: 4 }}>{s.icon}</div>
                <div style={{ fontWeight: 800, fontSize: 20, color: s.color }}>{s.value}</div>
                <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{s.label}</div>
              </div>
            ))}
          </div>
        )}

        <div className="fade-up" style={{ marginBottom: 24 }}>
          <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 6 }}>
            {selectedRole ? `${selectedRole.icon} ${selectedRole.label} Interview Prep` : 'Set up your interview'}
          </h1>
          <p style={{ color: 'var(--text2)', fontSize: 14 }}>Topic-based questions · Resume-based questions · Mock interviews · AI feedback</p>
        </div>

        {/* Step 1 — Role */}
        <div className="card fade-up" style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
            <div style={{ width: 24, height: 24, borderRadius: '50%', background: 'linear-gradient(135deg,var(--accent),var(--accent2))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 800, color: '#fff', flexShrink: 0 }}>1</div>
            <h3 style={{ fontSize: 15, fontWeight: 700 }}>Select your target role</h3>
          </div>
          {rolesLoading ? (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[1,2,3,4,5,6].map(i => <div key={i} style={{ width: 120, height: 44, borderRadius: 12, background: 'var(--bg3)', opacity: 0.5 }} />)}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {CATEGORIES.map(cat => {
                const catRoles = grouped[cat];
                if (!catRoles?.length) return null;
                const c = CAT_COLORS[cat];
                return (
                  <div key={cat}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: c.text, textTransform: 'uppercase', letterSpacing: 1.5 }}>{cat}</span>
                      <div style={{ flex: 1, height: 1, background: c.border }} />
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {catRoles.map(role => {
                        const isSelected = config.role === role.id;
                        return (
                          <button key={role.id}
                            onClick={() => setConfig(prev => ({ ...prev, role: role.id, topic: '' }))}
                            style={{
                              padding: '9px 16px', borderRadius: 12, border: '1.5px solid',
                              borderColor: isSelected ? c.text : 'var(--border)',
                              background: isSelected ? c.bg : 'var(--bg3)',
                              cursor: 'pointer', transition: 'all 0.15s',
                              display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font)',
                            }}>
                            <span style={{ fontSize: 17 }}>{role.icon}</span>
                            <span style={{ fontSize: 13, fontWeight: 600, color: isSelected ? c.text : 'var(--text2)', whiteSpace: 'nowrap' }}>{role.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Step 2 + 3 */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 16, marginBottom: 16 }}>
          <div className="card fade-up">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <div style={{ width: 24, height: 24, borderRadius: '50%', background: 'linear-gradient(135deg,var(--accent),var(--accent2))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 800, color: '#fff', flexShrink: 0 }}>2</div>
              <h3 style={{ fontSize: 15, fontWeight: 700 }}>Pick a topic</h3>
            </div>
            {topics.length === 0
              ? <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text3)', fontSize: 13 }}><div className="spinner" /><span>Loading topics...</span></div>
              : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, maxHeight: 180, overflowY: 'auto' }}>
                  {topics.map(t => (
                    <button key={t} onClick={() => setConfig(c => ({ ...c, topic: t }))}
                      style={{
                        padding: '6px 12px', borderRadius: 99, border: '1px solid', cursor: 'pointer',
                        borderColor: config.topic === t ? 'var(--accent)' : 'var(--border)',
                        background: config.topic === t ? 'rgba(79,142,247,0.15)' : 'var(--bg3)',
                        color: config.topic === t ? 'var(--accent)' : 'var(--text2)',
                        fontFamily: 'var(--font)', fontSize: 12, fontWeight: 600, transition: 'all 0.12s',
                      }}>
                      {t}
                    </button>
                  ))}
                </div>
              )
            }
          </div>

          <div className="card fade-up">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <div style={{ width: 24, height: 24, borderRadius: '50%', background: 'linear-gradient(135deg,var(--accent),var(--accent2))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 800, color: '#fff', flexShrink: 0 }}>3</div>
              <h3 style={{ fontSize: 15, fontWeight: 700 }}>Set difficulty</h3>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {DIFFICULTIES.map(d => {
                const info = DIFF_INFO[d];
                const isSelected = config.difficulty === d;
                return (
                  <button key={d} onClick={() => setConfig(c => ({ ...c, difficulty: d }))}
                    style={{
                      padding: '11px 14px', borderRadius: 12, border: '1.5px solid', cursor: 'pointer',
                      borderColor: isSelected ? info.color : 'var(--border)',
                      background: isSelected ? `rgba(${d==='Easy'?'34,197,94':d==='Medium'?'245,158,11':'239,68,68'},0.08)` : 'var(--bg3)',
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      fontFamily: 'var(--font)', transition: 'all 0.15s',
                    }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <span>{info.icon}</span>
                      <span style={{ fontWeight: 700, fontSize: 14, color: isSelected ? info.color : 'var(--text)' }}>{d}</span>
                    </div>
                    <span style={{ fontSize: 11, color: 'var(--text3)' }}>{info.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Step 4 — Resume with RAG indicator */}
        <div className="card fade-up" style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 24, height: 24, borderRadius: '50%', background: 'linear-gradient(135deg,var(--accent),var(--accent2))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 800, color: '#fff', flexShrink: 0 }}>4</div>
              <div>
                <h3 style={{ fontSize: 15, fontWeight: 700 }}>
                  Resume <span style={{ fontWeight: 400, color: 'var(--text3)', fontSize: 12 }}>(optional but recommended)</span>
                </h3>
                <p style={{ fontSize: 12, color: 'var(--text3)' }}>
                  {ragAvailable
                    ? 'RAG-powered — AI retrieves your most relevant experience for each question'
                    : 'AI references your actual projects in feedback'}
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              {ragAvailable && hasResume && <span className="badge badge-green">⚡ RAG Indexed</span>}
              {!ragAvailable && hasResume && <span className="badge badge-blue">✓ Uploaded</span>}
            </div>
          </div>
          <div {...getRootProps()} style={{
            border: `2px dashed ${isDragActive ? 'var(--accent)' : hasResume ? 'rgba(34,197,94,0.4)' : 'var(--border)'}`,
            borderRadius: 12, padding: '16px', textAlign: 'center', cursor: 'pointer',
            background: isDragActive ? 'rgba(79,142,247,0.05)' : hasResume ? 'rgba(34,197,94,0.03)' : 'var(--bg3)',
            transition: 'all 0.2s',
          }}>
            <input {...getInputProps()} />
            {uploadLoading
              ? <div className="spinner" style={{ margin: '0 auto' }} />
              : <p style={{ fontSize: 13, color: 'var(--text2)', margin: 0 }}>
                  {isDragActive ? 'Drop PDF here' : hasResume ? '📄 Resume indexed — drop new PDF to re-index' : '📄 Drag & drop PDF, or click to browse'}
                </p>
            }
          </div>
        </div>

        {/* Action buttons */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 10 }}>
          <button onClick={startInterview} disabled={loading || !config.topic} className="btn btn-primary btn-lg" style={{ flex: 2 }}>
            🎯 Start Interview
          </button>
          <button onClick={startMock} disabled={loading} className="btn btn-secondary btn-lg" style={{ flex: 1 }}>
            📋 Mock (5 Questions)
          </button>
        </div>

        {/* Resume Questions button — NEW */}
        <div style={{ position: 'relative' }}>
          <button onClick={startResumeInterview}
            disabled={!hasResume}
            className="btn btn-lg"
            style={{
              width: '100%',
              background: hasResume ? 'linear-gradient(135deg, rgba(124,92,252,0.15), rgba(79,142,247,0.15))' : 'var(--bg3)',
              border: `1.5px solid ${hasResume ? 'rgba(124,92,252,0.5)' : 'var(--border)'}`,
              color: hasResume ? 'var(--accent2)' : 'var(--text3)',
              cursor: hasResume ? 'pointer' : 'not-allowed',
            }}>
            🧠 Ask Me About My Projects
            {ragAvailable && hasResume && <span className="badge badge-purple" style={{ marginLeft: 8, fontSize: 10 }}>RAG Powered</span>}
            {!hasResume && <span style={{ fontSize: 12, marginLeft: 8, color: 'var(--text3)' }}>— upload resume to unlock</span>}
          </button>
        </div>

        <p style={{ textAlign: 'center', marginTop: 10, fontSize: 12, color: 'var(--text3)' }}>
          Topic interview · Mock interview · Resume-based interview (your actual projects)
        </p>
      </div>
    </div>
  );
}
