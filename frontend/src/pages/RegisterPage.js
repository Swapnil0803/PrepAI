import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

const ROLES = [
  { id: 'SDET',         label: 'SDET',          icon: '🧪' },
  { id: 'SDE',          label: 'SDE',            icon: '⚙️' },
  { id: 'Full Stack',   label: 'Full Stack',     icon: '🌐' },
  { id: 'Frontend',     label: 'Frontend',       icon: '🎨' },
  { id: 'Campus',       label: 'Campus',         icon: '🎓' },
  { id: 'DSA',          label: 'DSA',            icon: '🧩' },
];

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', targetRole: 'SDET' });
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password.length < 6) return toast.error('Password must be at least 6 characters');
    setLoading(true);
    try {
      await register(form.name, form.email, form.password, form.targetRole);
      toast.success("Account created! Let's start prepping 🚀");
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed');
    } finally { setLoading(false); }
  };

  const inputStyle = {
    width: '100%', padding: '11px 14px',
    background: 'var(--bg3)', border: '1px solid var(--border)',
    borderRadius: 10, color: 'var(--text)',
    fontFamily: 'var(--font)', fontSize: 14, outline: 'none',
    transition: 'border-color 0.2s',
  };

  const labelStyle = { fontSize: 12, fontWeight: 600, color: 'var(--text2)', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)', padding: 20 }}>
      <div style={{ position: 'fixed', top: '15%', left: '50%', transform: 'translateX(-50%)', width: 700, height: 500, background: 'radial-gradient(circle, rgba(124,92,252,0.07) 0%, transparent 70%)', pointerEvents: 'none' }} />

      <div className="fade-up" style={{ width: '100%', maxWidth: 440 }}>

        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <div style={{ width: 44, height: 44, background: 'linear-gradient(135deg, var(--accent), var(--accent2))', borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, boxShadow: '0 8px 24px rgba(79,142,247,0.3)' }}>🎯</div>
            <span style={{ fontSize: 28, fontWeight: 800, background: 'linear-gradient(135deg, var(--accent), var(--accent2))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>PrepAI</span>
          </div>
          <p style={{ color: 'var(--text2)', fontSize: 14 }}>Start your AI-powered interview prep</p>
        </div>

        <div className="card" style={{ padding: '32px 28px', borderColor: 'rgba(124,92,252,0.2)' }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Create your account</h2>
          <p style={{ color: 'var(--text2)', fontSize: 13, marginBottom: 22 }}>Free forever. No card needed.</p>

          <form onSubmit={handleSubmit}>
            {/* Name */}
            <div style={{ marginBottom: 14 }}>
              <label style={labelStyle}>Full Name</label>
              <input type="text" required value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="Swapnil Sakpal"
                style={inputStyle}
                onFocus={e => e.target.style.borderColor = 'var(--accent)'}
                onBlur={e => e.target.style.borderColor = 'var(--border)'}
              />
            </div>

            {/* Email */}
            <div style={{ marginBottom: 14 }}>
              <label style={labelStyle}>Email</label>
              <input type="email" required value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                placeholder="you@email.com"
                style={inputStyle}
                onFocus={e => e.target.style.borderColor = 'var(--accent)'}
                onBlur={e => e.target.style.borderColor = 'var(--border)'}
              />
            </div>

            {/* Password with toggle */}
            <div style={{ marginBottom: 18 }}>
              <label style={labelStyle}>Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPass ? 'text' : 'password'} required minLength={6}
                  value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                  placeholder="Min 6 characters"
                  style={{ ...inputStyle, paddingRight: 44 }}
                  onFocus={e => e.target.style.borderColor = 'var(--accent)'}
                  onBlur={e => e.target.style.borderColor = 'var(--border)'}
                />
                <button type="button" onClick={() => setShowPass(!showPass)}
                  style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', fontSize: 16, padding: 2, display: 'flex', alignItems: 'center' }}>
                  {showPass ? '🙈' : '👁️'}
                </button>
              </div>
              {/* Password strength indicator */}
              {form.password.length > 0 && (
                <div style={{ marginTop: 8, display: 'flex', gap: 4 }}>
                  {[1, 2, 3].map(i => (
                    <div key={i} style={{
                      flex: 1, height: 3, borderRadius: 2, transition: 'background 0.3s',
                      background: form.password.length >= i * 3
                        ? (form.password.length >= 9 ? 'var(--green)' : form.password.length >= 6 ? 'var(--yellow)' : 'var(--red)')
                        : 'var(--border)'
                    }} />
                  ))}
                  <span style={{ fontSize: 11, color: 'var(--text3)', marginLeft: 4 }}>
                    {form.password.length < 6 ? 'Weak' : form.password.length < 9 ? 'Good' : 'Strong'}
                  </span>
                </div>
              )}
            </div>

            {/* Target Role */}
            <div style={{ marginBottom: 24 }}>
              <label style={labelStyle}>Preparing for</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {ROLES.map(r => (
                  <button key={r.id} type="button" onClick={() => setForm({ ...form, targetRole: r.id })}
                    style={{
                      padding: '8px 14px', borderRadius: 10, border: '1px solid', cursor: 'pointer',
                      borderColor: form.targetRole === r.id ? 'var(--accent)' : 'var(--border)',
                      background: form.targetRole === r.id ? 'rgba(79,142,247,0.12)' : 'var(--bg3)',
                      color: form.targetRole === r.id ? 'var(--accent)' : 'var(--text2)',
                      fontFamily: 'var(--font)', fontSize: 13, fontWeight: 600,
                      display: 'flex', alignItems: 'center', gap: 6, transition: 'all 0.15s',
                    }}>
                    <span>{r.icon}</span>{r.label}
                  </button>
                ))}
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn btn-primary btn-lg" style={{ width: '100%' }}>
              {loading ? <><div className="spinner" style={{ width: 18, height: 18 }} /> Creating account...</> : 'Create Account & Start Prepping →'}
            </button>
          </form>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '20px 0 0' }}>
            <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
            <span style={{ fontSize: 12, color: 'var(--text3)' }}>
              Already have an account? <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}>Sign in</Link>
            </span>
            <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
          </div>
        </div>
      </div>
    </div>
  );
}
