import React from 'react';
import { Link } from 'react-router-dom';
import styles from './pages css/Home.module.css';

const Home = () => {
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
  ];

  return (
    <div className={styles.homePage}>
      <header className={styles.topBar}>
        <div className={styles.brand}>
          <span className={styles.brandIcon}>J</span>
          <span>JEE Test Platform</span>
        </div>

        <span className={styles.brandTag}>NSS IIT Roorkee</span>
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
                <div className={styles.testNumber}>
                  0{test.id}
                </div>

                <h3>{test.title}</h3>

                <p>{test.description}</p>

                <Link
                  to={`/mocktest/${test.id}`}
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
      </footer>
    </div>
  );
};

export default Home;