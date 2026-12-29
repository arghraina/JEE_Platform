import React, { useEffect, useRef } from 'react';
import {
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
  useParams
} from 'react-router-dom';

import Home from './pages/Home';
import MockTest from './pages/Mocktest';
import Result from './pages/Result';
import History from './pages/History';

import { getAttempts, getUser, saveAttempt } from './services/auth';

import 'bootstrap/dist/css/bootstrap.min.css';
import './index.css';

const AuthCallback = () => {
  const navigate = useNavigate();
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    const params = new URLSearchParams(window.location.hash.substring(1));
    const token = params.get('token');

    if (token) {
      localStorage.setItem('token', token);
      window.history.replaceState(null, '', '/');
      navigate('/', { replace: true });
    } else {
      navigate('/?authError=login_failed', { replace: true });
    }
  }, [navigate]);

  return (
    <div className="loading-screen">
      Signing you in...
    </div>
  );
};

// Normal navigation aur direct URL dono par login check.
const TestGuard = () => {
  const { id } = useParams();
  const [status, setStatus] = React.useState('checking');

  useEffect(() => {
    let active = true;

    if (!getUser()) {
      sessionStorage.setItem('jeePendingTest', String(id));
      setStatus('login');

      return () => {
        active = false;
      };
    }

    getAttempts()
      .then((attempts) => {
        if (!active) return;

        const completed = attempts.some(
          (attempt) => Number(attempt.mockId) === Number(id)
        );

        setStatus(completed ? 'taken' : 'open');
      })
      .catch((error) => {
        console.error('Unable to check test status:', error);
        if (active) setStatus('error');
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (status === 'checking') {
    return <div className="loading-screen">Checking test status...</div>;
  }

  if (status === 'login') {
    return (
      <Navigate
        to="/"
        replace
        state={{ loginRequired: true }}
      />
    );
  }

  if (status === 'error') {
    return (
      <div className="loading-screen">
        <p>Unable to check test status. Please try again.</p>
        <a href="/">Back to Home</a>
      </div>
    );
  }

  if (status === 'taken') {
    return <Navigate to={`/history/${id}`} replace />;
  }

  return <MockTest />;
};

const App = () => {
  const location = useLocation();
  const savedResultKeys = useRef(new Set());

  // Completed test ko logged-in user ki history mein save karo.
  useEffect(() => {
    if (location.pathname !== '/result' || !getUser()) return;

    let result = location.state;

    if (!result) {
      try {
        result = JSON.parse(
          sessionStorage.getItem('jeeLatestResult') || 'null'
        );
      } catch (error) {
        console.error('Unable to read latest result:', error);
        return;
      }
    }

    if (!result?.mockId) return;

    const resultKey = `${result.mockId}:${result.completedAt || result.score || 'result'}`;

    if (savedResultKeys.current.has(resultKey)) return;

    savedResultKeys.current.add(resultKey);
    saveAttempt(result);
  }, [location.pathname, location.key, location.state]);

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/auth/callback" element={<AuthCallback />} />
      <Route path="/mocktest/:id" element={<TestGuard />} />
      <Route path="/history" element={<History />} />
      <Route path="/history/:mockId" element={<History />} />
      <Route path="/result" element={<Result />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default App;