import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import LoginPage    from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import HomePage     from './pages/HomePage';
import InterviewPage from './pages/InterviewPage';
import HistoryPage  from './pages/HistoryPage';
import DashboardPage from './pages/DashboardPage';
import { SessionDetailPage } from './pages/HistoryPage';

const Private = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
      <div className="spinner" style={{ width: 36, height: 36 }} />
    </div>
  );
  return user ? children : <Navigate to="/login" />;
};

const App = () => (
  <AuthProvider>
    <BrowserRouter>
      <Toaster position="top-right" toastOptions={{
        style: { background: '#1A2340', color: '#E8EEFF', border: '1px solid #253050', fontFamily: 'Sora, sans-serif' }
      }} />
      <Routes>
        <Route path="/login"    element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/"         element={<Private><HomePage /></Private>} />
        <Route path="/interview" element={<Private><InterviewPage /></Private>} />
        <Route path="/history"  element={<Private><HistoryPage /></Private>} />
        <Route path="/dashboard" element={<Private><DashboardPage /></Private>} />
        <Route path="/session/:id" element={<Private><SessionDetailPage /></Private>} />
        <Route path="*"         element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  </AuthProvider>
);

export default App;
