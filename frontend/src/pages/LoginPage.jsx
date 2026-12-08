import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

export default function LoginPage() {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const { login } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    if (mode === 'register') {
      if (!name.trim()) {
        setError('Please enter your full name.');
        return;
      }
      if (!/^\d{10}$/.test(phone.trim())) {
        setError('Phone number must be exactly 10 digits.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'register') {
        await apiRequest('/auth/register', {
          method: 'POST',
          body: {
            name: name.trim(),
            email: email.trim(),
            password,
            phone: phone.trim()
          }
        });
        setSuccess('Account created. Sign in with your new credentials.');
        setMode('login');
        setPassword('');
      } else {
        const data = await apiRequest('/auth/login', {
          method: 'POST',
          body: {
            email: email.trim(),
            password
          }
        });
        login(data.user, data.token);
        if (data.user.role === 'doctor') {
          navigate('/doctor');
        } else {
          navigate('/dashboard');
        }
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-split">
      <section className="login-editorial">
        <div>
          <span className="eyebrow" style={{ color: '#a3c9a8' }}>
            Multi-Speciality Clinic Platform
          </span>
          <h1 className="editorial-wordmark">MediSlot</h1>
          <p className="editorial-tagline">
            Precision clinic scheduling, live consultation tracking, and zero slot conflicts.
          </p>
        </div>

        <div className="editorial-meta">
          <span>Morning Consultation Hours: 09:00 – 12:30</span>
          <span>In-Person &amp; Video Consultations Supported</span>
        </div>

        <div className="editorial-geo" aria-hidden="true">
          <div className="geo-ring" />
          <div className="geo-ring geo-ring--inner" />
          <div className="geo-cross-h" />
          <div className="geo-cross-v" />
        </div>
      </section>

      <section className="login-form-pane">
        <div className="login-box">
          <span className="eyebrow">Portal Access</span>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '20px', letterSpacing: '-0.02em' }}>
            {mode === 'login' ? 'Sign in to your account' : 'Register as a patient'}
          </h2>

          <div className="auth-tabs">
            <button
              type="button"
              className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
              onClick={() => {
                setMode('login');
                setError('');
                setSuccess('');
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
              onClick={() => {
                setMode('register');
                setError('');
                setSuccess('');
              }}
            >
              Patient Register
            </button>
          </div>

          {error && <div className="alert alert-error">{error}</div>}
          {success && <div className="alert alert-success">{success}</div>}

          <form onSubmit={handleSubmit}>
            {mode === 'register' && (
              <div className="form-group">
                <label htmlFor="name">Full Name</label>
                <input
                  id="name"
                  type="text"
                  className="form-control"
                  placeholder="e.g. Jenil Bhisra"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            )}

            <div className="form-group">
              <label htmlFor="email">Email Address</label>
              <input
                id="email"
                type="email"
                className="form-control"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            {mode === 'register' && (
              <div className="form-group">
                <label htmlFor="phone">Phone Number (10 digits)</label>
                <input
                  id="phone"
                  type="tel"
                  className="form-control"
                  placeholder="9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            )}

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <div className="password-wrap">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-control"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={loading}
            >
              {loading
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Continue to MediSlot'
                  : 'Create Patient Account'}
            </button>
          </form>

          <div className="demo-box">
            <span className="eyebrow" style={{ marginBottom: '4px' }}>Seeded Demo Accounts</span>
            <div>Patient 1: <strong>patient1@medislot.local</strong> / Patient@123</div>
            <div>Patient 2: <strong>patient2@medislot.local</strong> / Patient@123</div>
            <div>Doctor: <strong>doctor@medislot.local</strong> / Doctor@123</div>
          </div>
        </div>
      </section>
    </div>
  );
}
