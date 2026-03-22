import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/sessions/dashboard').then(r => { setData(r.data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
      <div className="spinner" style={{ width: 36, height: 36 }} />
    </div>
  );

  const tooltipStyle = { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, fontFamily: 'var(--font)', fontSize: 12 };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <nav style={{ borderBottom: '1px solid var(--border)', padding: '0 32px', height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--bg2)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 28, height: 28, background: 'linear-gradient(135deg, var(--accent), var(--accent2))', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>🎯</div>
          <span style={{ fontWeight: 800, fontSize: 16, background: 'linear-gradient(135deg, var(--accent), var(--accent2))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>PrepAI</span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => navigate('/')} className="btn btn-ghost btn-sm">🎯 Practice</button>
          <button onClick={() => navigate('/history')} className="btn btn-ghost btn-sm">📋 History</button>
          <button onClick={logout} className="btn btn-ghost btn-sm" style={{ color: 'var(--text3)' }}>Logout</button>
        </div>
      </nav>

      <div style={{ maxWidth: 960, margin: '0 auto', padding: '36px 24px' }}>
        <h1 style={{ fontSize: 24, fontWeight: 800, marginBottom: 6 }}>Your Progress</h1>
        <p style={{ color: 'var(--text2)', marginBottom: 32 }}>Track your improvement across topics and roles</p>

        {!data?.stats?.totalSessions ? (
          <div className="card" style={{ textAlign: 'center', padding: 60 }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>📊</div>
            <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>No data yet</h3>
            <p style={{ color: 'var(--text2)', marginBottom: 20 }}>Complete a few interview sessions to see your analytics here</p>
            <button onClick={() => navigate('/')} className="btn btn-primary">Start Practicing →</button>
          </div>
        ) : (
          <>
            {/* Top stats */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 24 }}>
              {[
                { label: 'Total Sessions', value: data.stats.totalSessions, icon: '✅', color: 'var(--accent)' },
                { label: 'Avg Score', value: `${data.stats.avgScore}/10`, icon: '⭐', color: 'var(--yellow)' },
                { label: 'This Week', value: data.stats.thisWeek, icon: '🔥', color: 'var(--green)' },
                { label: 'Saved Questions', value: data.stats.savedCount, icon: '🔖', color: 'var(--accent2)' },
              ].map(s => (
                <div key={s.label} className="card" style={{ textAlign: 'center', padding: '20px 16px' }}>
                  <div style={{ fontSize: 24, marginBottom: 8 }}>{s.icon}</div>
                  <div style={{ fontSize: 26, fontWeight: 800, color: s.color, marginBottom: 4 }}>{s.value}</div>
                  <div style={{ fontSize: 12, color: 'var(--text2)' }}>{s.label}</div>
                </div>
              ))}
            </div>

            {/* Score trend chart */}
            {data.trend?.length > 1 && (
              <div className="card" style={{ marginBottom: 20 }}>
                <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text2)', marginBottom: 20 }}>📈 Score Trend (Last 10 Sessions)</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={data.trend}>
                    <XAxis dataKey="index" tick={{ fill: 'var(--text3)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 10]} tick={{ fill: 'var(--text3)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}/10`, 'Score']} labelFormatter={i => `Session ${i}`} />
                    <Line type="monotone" dataKey="score" stroke="var(--accent)" strokeWidth={2.5} dot={{ fill: 'var(--accent)', r: 4 }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Weak + strong topics */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
              {data.weakTopics?.length > 0 && (
                <div className="card" style={{ borderColor: 'rgba(239,68,68,0.3)' }}>
                  <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--red)', marginBottom: 14 }}>⚠️ Focus Areas</h3>
                  {data.weakTopics.map(t => (
                    <div key={t._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <span style={{ fontSize: 13, color: 'var(--text2)' }}>{t._id}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 60, height: 4, background: 'var(--bg3)', borderRadius: 2, overflow: 'hidden' }}>
                          <div style={{ width: `${(t.avgScore / 10) * 100}%`, height: '100%', background: 'var(--red)', borderRadius: 2 }} />
                        </div>
                        <span style={{ fontSize: 12, color: 'var(--red)', fontWeight: 600 }}>{t.avgScore.toFixed(1)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {data.strongTopics?.length > 0 && (
                <div className="card" style={{ borderColor: 'rgba(34,197,94,0.3)' }}>
                  <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--green)', marginBottom: 14 }}>💪 Strong Topics</h3>
                  {data.strongTopics.map(t => (
                    <div key={t._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <span style={{ fontSize: 13, color: 'var(--text2)' }}>{t._id}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 60, height: 4, background: 'var(--bg3)', borderRadius: 2, overflow: 'hidden' }}>
                          <div style={{ width: `${(t.avgScore / 10) * 100}%`, height: '100%', background: 'var(--green)', borderRadius: 2 }} />
                        </div>
                        <span style={{ fontSize: 12, color: 'var(--green)', fontWeight: 600 }}>{t.avgScore.toFixed(1)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Role breakdown */}
            {data.roleBreakdown?.length > 0 && (
              <div className="card" style={{ marginBottom: 20 }}>
                <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text2)', marginBottom: 20 }}>📊 Score by Role</h3>
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={data.roleBreakdown} barSize={40}>
                    <XAxis dataKey="_id" tick={{ fill: 'var(--text2)', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 10]} tick={{ fill: 'var(--text3)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v.toFixed(1)}/10`, 'Avg Score']} />
                    <Bar dataKey="avgScore" radius={[6, 6, 0, 0]}>
                      {data.roleBreakdown.map((_, i) => (
                        <Cell key={i} fill={['var(--accent)', 'var(--accent2)', 'var(--green)'][i % 3]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            <div style={{ textAlign: 'center' }}>
              <button onClick={() => navigate('/')} className="btn btn-primary btn-lg">🎯 Keep Practicing</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
