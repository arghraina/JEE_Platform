import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import Result from './Result';
import { getAttempt, getAttempts, getUser } from '../services/auth';

const History = () => {
  const { mockId } = useParams();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    setData(null);
    setError('');
    setLoading(true);

    if (!getUser()) {
      setError('Please sign in to view your test history.');
      setLoading(false);

      return () => {
        active = false;
      };
    }

    const request = mockId ? getAttempt(mockId) : getAttempts();

    request
      .then((result) => {
        if (active) setData(result);
      })
      .catch((requestError) => {
        console.error('History request failed:', requestError);

        if (active) {
          setError('Unable to load your test history. Please try again.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [mockId]);

  const summary = (attempt) => {
    const completedAt = attempt.completedAt
      ? new Date(attempt.completedAt).toLocaleString()
      : 'Date unavailable';

    return `Score ${attempt.score ?? 0} | Correct ${attempt.correct ?? 0} | Incorrect ${attempt.incorrect ?? 0} | Attempted ${attempt.attempted ?? 0}/${attempt.total ?? 0} | ${completedAt}`;
  };

  if (mockId && data) {
    return (
      <Result
        resultData={data}
        backPath="/history"
        backLabel="← Back to History"
      />
    );
  }

  return (
    <main className="history-page">
      <div className="history-container">
        <div className="history-heading">
          <div>
            <span className="history-eyebrow">YOUR PERFORMANCE</span>
            <h1>Test History</h1>
            <p>Review your previous mock test attempts.</p>
          </div>

          <Link to="/" className="history-home-btn">
            ← Home
          </Link>
        </div>

        {loading && (
          <p className="history-message">Loading history...</p>
        )}

        {error && (
          <p className="history-message history-error">{error}</p>
        )}

        {!loading && !error && Array.isArray(data) && data.length === 0 && (
          <div className="history-empty">
            <h3>No tests attempted yet</h3>
            <p>Your completed mock tests will appear here.</p>

            <Link to="/" className="history-start-btn">
              Explore Mock Tests
            </Link>
          </div>
        )}

        {!loading && !error && Array.isArray(data) && data.length > 0 && (
          <div className="history-list">
            {data.map((attempt) => (
              <article
                className="history-card"
                key={attempt._id || attempt.mockId}
              >
                <div>
                  <span className="history-card-label">
                    COMPLETED MOCK EXAM
                  </span>

                  <h2>Mock Test {attempt.mockId}</h2>

                  <p>{summary(attempt)}</p>
                </div>

                <Link
                  to={`/history/${attempt.mockId}`}
                  className="history-view-btn"
                >
                  View Result <span>→</span>
                </Link>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
};

export default History;