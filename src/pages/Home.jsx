import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import styles from './pages css/Home.module.css';
import Footer from '../components/Footer';

import { getUser, loginUrl, logout } from '../services/auth';

const tests = [
  {
    id: 1,
    title: 'Mock Test 1',
    description: 'Test your preparation with the first mock examination.',
    color: 'primary',
  },
  {
    id: 2,
    title: 'Mock Test 2',
    description: 'Challenge yourself with another JEE practice paper.',
    color: 'success',
  },
  {
    id: 3,
    title: 'Mock Test 3',
    description: 'Evaluate your preparation with the third mock test.',
    color: 'warning',
  },
  {
    id: 4,
    title: 'Mock Test 4',
    description: 'Continue your JEE preparation with another mock examination.',
    color: 'primary',
  },
  {
    id: 5,
    title: 'Mock Test 5',
    description: 'Challenge yourself with a new JEE practice paper.',
    color: 'success',
  },
  {
    id: 6,
    title: 'Mock Test 6',
    description: 'Evaluate your preparation with another mock test.',
    color: 'warning',
  },
  {
    id: 7,
    title: 'Mock Test 7',
    description: 'Test your understanding across all three subjects.',
    color: 'primary',
  },
  {
    id: 8,
    title: 'Mock Test 8',
    description: 'Take another step towards your JEE goals.',
    color: 'success',
  },
  {
    id: 9,
    title: 'Mock Test 9',
    description: 'Practice and improve your examination strategy.',
    color: 'warning',
  },
  {
    id: 10,
    title: 'Mock Test 10',
    description: 'Challenge yourself with a comprehensive mock test.',
    color: 'primary',
  },
  {
    id: 11,
    title: 'Mock Test 11',
    description: 'Keep improving with another JEE examination.',
    color: 'success',
  },
  {
    id: 12,
    title: 'Mock Test 12',
    description: 'Evaluate your preparation and identify weak areas.',
    color: 'warning',
  },
  {
    id: 13,
    title: 'Mock Test 13',
    description: 'Practice more to strengthen your JEE preparation.',
    color: 'primary',
  },
  {
    id: 14,
    title: 'Mock Test 14',
    description: 'Push your preparation further with another mock test.',
    color: 'success',
  },
  {
    id: 15,
    title: 'Mock Test 15',
    description: 'Take on the final mock examination in this series.',
    color: 'warning',
  },
];

const Home = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [user, setUser] = useState(getUser);
  const [showLogin, setShowLogin] = useState(
    Boolean(location.state?.loginRequired)
  );

  // Google login ke baad requested test ko open karo.
  useEffect(() => {
    if (!user) return;

    const pendingTest = sessionStorage.getItem('jeePendingTest');

    if (pendingTest) {
      sessionStorage.removeItem('jeePendingTest');
      navigate(`/mocktest/${pendingTest}`, { replace: true });
    }
  }, [user, navigate]);

  const handleTestClick = (event, id) => {
    const currentUser = getUser();

    if (!currentUser) {
      event.preventDefault();
      sessionStorage.setItem('jeePendingTest', String(id));
      setUser(null);
      setShowLogin(true);
    }
  };

  const closeLogin = () => {
    setShowLogin(false);
    sessionStorage.removeItem('jeePendingTest');
  };

  const handleLogout = () => {
    logout();
    setUser(null);
    navigate('/', { replace: true });
  };

  return (
    <div className={styles.homePage}>
      <header className={styles.topBar}>
        <div className={styles.brand}>
          <span className={styles.brandIcon}>J</span>
          <span>JEE Test Platform</span>
        </div>

        <div className={styles.headerRight}>
          {user ? (
            <div className={styles.accountActions}>
              <Link to="/history" className={styles.historyLink}>
                My History
              </Link>

              <span className={styles.userName}>
                {user.name || user.email || 'User'}
              </span>

              <button
                type="button"
                className={styles.authButton}
                onClick={handleLogout}
              >
                Sign out
              </button>
            </div>
          ) : (
            <button
              type="button"
              className={styles.authButton}
              onClick={() => setShowLogin(true)}
            >
              Sign in
            </button>
          )}
        </div>
      </header>

      <main className={styles.hero}>
        <div className={styles.heroContent}>
          <span className={styles.heroBadge}>
            YOUR JEE PREPARATION PARTNER
          </span>

          <h1>
            Prepare Better.
            <br />
            <span>Perform Better.</span>
          </h1>

          <p className={styles.heroDescription}>
            JEE is a journey of ups and downs, but all it takes is trust,
            consistency, and the right preparation.
          </p>

          <div className={styles.sectionHeading}>
            <div>
              <h2>Choose Your Mock Test</h2>
              <p>Select a test and start practising.</p>
            </div>
          </div>

          <div className={styles.testGrid}>
            {tests.map((test) => (
              <div className={styles.testCard} key={test.id}>
                <div className={styles.testNumber}>0{test.id}</div>

                <h3>{test.title}</h3>

                <p>{test.description}</p>

                <Link
                  to={`/mocktest/${test.id}`}
                  onClick={(event) => handleTestClick(event, test.id)}
                  className={`${styles.testButton} ${styles[test.color]}`}
                >
                  Start Test <span>→</span>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </main>

      <footer className={styles.footer}>
        © {new Date().getFullYear()} NSS IIT Roorkee
        <br/>
        Developed by Argh Raina
      </footer>

      {showLogin && (
        <div className={styles.modalOverlay} onClick={closeLogin}>
          <div
            className={styles.loginModal}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className={styles.closeModal}
              onClick={closeLogin}
              aria-label="Close sign in dialog"
            >
              ×
            </button>

            <div className={styles.modalIcon}>J</div>

            <span className={styles.modalEyebrow}>
              JEE TEST PLATFORM
            </span>

            <h2>Sign in to continue</h2>

            <p>
              Please sign in with your Google account before starting a mock
              test. Your attempts and performance history will be saved to
              your account.
            </p>

            <a
              href={loginUrl('google')}
              className={styles.googleButton}
            >
              <span>G</span>
              Continue with Google
            </a>

            <button
              type="button"
              className={styles.cancelButton}
              onClick={closeLogin}
            >
              Maybe later
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Home;