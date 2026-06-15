import React, { useState, useEffect } from 'react';
import { 
  GraduationCap, 
  Lock, 
  Mail, 
  User, 
  ArrowRight, 
  Sparkles, 
  BookOpen, 
  BarChart3, 
  MessageSquare,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import { authApi } from '../api/api';
import './AuthPage.css';

export default function AuthPage({ onAuthSuccess }) {
  const [activeTab, setActiveTab] = useState('login'); 
  const [isLoading, setIsLoading] = useState(false);

  
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  
  const [passChecks, setPassChecks] = useState({
    length: false,
    number: false,
    special: false,
    match: false
  });

  
  useEffect(() => {
    if (activeTab === 'signup') {
      setPassChecks({
        length: password.length >= 8,
        number: /\d/.test(password),
        special: /[!@#$%^&*(),.?":{}|<>]/.test(password),
        match: password === confirmPassword && password.length > 0
      });
    }
  }, [password, confirmPassword, activeTab]);

  const resetForm = () => {
    setName('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    resetForm();
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error('Please fill in all fields');
      return;
    }

    setIsLoading(true);
    try {
      const data = await authApi.login(email, password);
      toast.success(`Welcome back, ${data.user.name}!`);
      onAuthSuccess(data.user, data.access_token);
    } catch (err) {
      toast.error(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    
    // Validate fields
    if (!name || !email || !password || !confirmPassword) {
      toast.error('Please fill in all fields');
      return;
    }

    // Check password rules
    if (!passChecks.length || !passChecks.number || !passChecks.special) {
      toast.error('Password does not meet the complexity requirements');
      return;
    }

    if (!passChecks.match) {
      toast.error('Passwords do not match');
      return;
    }

    setIsLoading(true);
    try {
      // 1. Register User
      await authApi.register(name, email, password);
      toast.success('Account created successfully!');
      
      // 2. Automatically log them in for a premium user experience
      const loginData = await authApi.login(email, password);
      onAuthSuccess(loginData.user, loginData.access_token);
    } catch (err) {
      toast.error(err.message || 'Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-container">
      {/* Decorative Blur Backgrounds */}
      <div className="auth-glow-1"></div>
      <div className="auth-glow-2"></div>

      {/* Left Pane: Marketing & Branding */}
      <div className="auth-left">
        <div className="auth-left-content">
          <div className="brand-wrapper animate-fade-in">
            <div className="brand-icon-wrapper">
              <GraduationCap size={28} color="#fff" />
            </div>
            <span className="brand-title gradient-text">SmartExam AI</span>
          </div>

          <h1 className="brand-tagline animate-fade-in">
            Analyze exam papers.<br />
            Focus your studying.<br />
            <span className="gradient-text-accent">Ace your exams.</span>
          </h1>

          <p className="brand-description animate-fade-in" style={{ animationDelay: '0.1s' }}>
            SmartExam AI is a machine-learning-powered analyzer that extracts questions from past papers, classifies them into topics, and calculates weightage stats to create an optimal, personalized study plan.
          </p>

          <div className="feature-list animate-fade-in" style={{ animationDelay: '0.2s' }}>
            <div className="feature-card">
              <div className="feature-icon-wrapper">
                <BookOpen size={20} />
              </div>
              <div className="feature-info">
                <h3>Optical Character Recognition (OCR)</h3>
                <p>Upload PDF exams or scanned images. Our pipeline extracts question text instantly.</p>
              </div>
            </div>

            <div className="feature-card">
              <div className="feature-icon-wrapper">
                <BarChart3 size={20} />
              </div>
              <div className="feature-info">
                <h3>Topic Weightage Analytics</h3>
                <p>Identify which topics represent the highest portion of marks and frequency over recent years.</p>
              </div>
            </div>

            <div className="feature-card">
              <div className="feature-icon-wrapper">
                <MessageSquare size={20} />
              </div>
              <div className="feature-info">
                <h3>Interactive Study Planner</h3>
                <p>Chat with our AI bot to generate schedules, predict upcoming topics, and clarify past questions.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Pane: Login & Signup Card */}
      <div className="auth-right animate-fade-in" style={{ animationDelay: '0.1s' }}>
        <div className="auth-card glass-panel">
          <div className="auth-header">
            <h2>Get Started</h2>
            <p>Access your exam analyzer panel</p>
          </div>

          {/* Login / Sign Up Tabs */}
          <div className="auth-tabs">
            <button 
              className={`auth-tab ${activeTab === 'login' ? 'active' : ''}`}
              onClick={() => handleTabChange('login')}
              disabled={isLoading}
            >
              Log In
            </button>
            <button 
              className={`auth-tab ${activeTab === 'signup' ? 'active' : ''}`}
              onClick={() => handleTabChange('signup')}
              disabled={isLoading}
            >
              Sign Up
            </button>
          </div>

          {/* Form */}
          {activeTab === 'login' ? (
            <form onSubmit={handleLoginSubmit}>
              <div className="form-group">
                <label className="form-label" htmlFor="login-email">Email Address</label>
                <div className="input-wrapper">
                  <Mail className="input-icon" size={18} />
                  <input
                    type="email"
                    id="login-email"
                    className="form-input"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="login-password">Password</label>
                <div className="input-wrapper">
                  <Lock className="input-icon" size={18} />
                  <input
                    type="password"
                    id="login-password"
                    className="form-input"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>

              <button 
                type="submit" 
                className="btn-primary" 
                disabled={isLoading}
                style={{ marginTop: '30px' }}
              >
                {isLoading ? <div className="spinner"></div> : (
                  <>
                    Log In
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignupSubmit}>
              <div className="form-group">
                <label className="form-label" htmlFor="signup-name">Full Name</label>
                <div className="input-wrapper">
                  <User className="input-icon" size={18} />
                  <input
                    type="text"
                    id="signup-name"
                    className="form-input"
                    placeholder="John Doe"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="signup-email">Email Address</label>
                <div className="input-wrapper">
                  <Mail className="input-icon" size={18} />
                  <input
                    type="email"
                    id="signup-email"
                    className="form-input"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="signup-password">Password</label>
                <div className="input-wrapper">
                  <Lock className="input-icon" size={18} />
                  <input
                    type="password"
                    id="signup-password"
                    className="form-input"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '12px' }}>
                <label className="form-label" htmlFor="signup-confirm-password">Confirm Password</label>
                <div className="input-wrapper">
                  <Lock className="input-icon" size={18} />
                  <input
                    type="password"
                    id="signup-confirm-password"
                    className="form-input"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>

              {/* Password strength indicators */}
              <div className="password-requirements">
                <div className={`requirement-item ${passChecks.length ? 'valid' : 'invalid'}`}>
                  {passChecks.length ? <CheckCircle size={14} color="var(--accent)" /> : <AlertCircle size={14} />}
                  <span>At least 8 characters</span>
                </div>
                <div className={`requirement-item ${passChecks.number ? 'valid' : 'invalid'}`}>
                  {passChecks.number ? <CheckCircle size={14} color="var(--accent)" /> : <AlertCircle size={14} />}
                  <span>At least 1 number</span>
                </div>
                <div className={`requirement-item ${passChecks.special ? 'valid' : 'invalid'}`}>
                  {passChecks.special ? <CheckCircle size={14} color="var(--accent)" /> : <AlertCircle size={14} />}
                  <span>At least 1 special character</span>
                </div>
                <div className={`requirement-item ${passChecks.match ? 'valid' : 'invalid'}`}>
                  {passChecks.match ? <CheckCircle size={14} color="var(--accent)" /> : <AlertCircle size={14} />}
                  <span>Passwords match</span>
                </div>
              </div>

              <button 
                type="submit" 
                className="btn-primary" 
                disabled={isLoading}
                style={{ marginTop: '24px' }}
              >
                {isLoading ? <div className="spinner"></div> : (
                  <>
                    Create Account
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}