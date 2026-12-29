import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import QuestionReview from '../components/QuestionReview';

const Bar = ({ correct, incorrect, total }) => (
  <div
    className="split-bar"
    role="img"
    aria-label={`${correct} correct, ${incorrect} incorrect, out of ${total}`}
  >
    <i
      className="ok"
      style={{
        width: `${total ? (correct / total) * 100 : 0}%`
      }}
    />

    <i
      className="bad"
      style={{
        width: `${total ? (incorrect / total) * 100 : 0}%`
      }}
    />
  </div>
);

const Result = () => {
  const location = useLocation();
  const navigate = useNavigate();

  let savedResult = null;

  try {
    savedResult = JSON.parse(
      sessionStorage.getItem('jeeLatestResult')
    );
  } catch (error) {
    console.error('Unable to retrieve saved result:', error);
  }

  const state = location.state || savedResult;

  if (!state || !state.total) {
    return (
      <div className="result-empty">
        <div className="result-empty-card">
          <h2>No Result Found</h2>

          <p>Try attempting a mock test first.</p>

          <button
            className="ui-btn primary"
            onClick={() => navigate('/', { replace: true })}
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  const {
    total,
    attempted,
    marked,
    correct = 0,
    score,
    subjectStats = {},
    mockId,
  } = state;

  const notAttempted = total - attempted;
  const incorrect = attempted - correct;

  const percentage = total > 0
    ? Math.round((correct / total) * 100)
    : 0;

  // Support both new results and older saved results.
  // New marking scheme: +4 correct, -0.25 incorrect, 0 unattempted.
  const finalScore = score ?? (
    (correct * 4) - (incorrect * 0.25)
  );

  // Display whole numbers without decimals.
  // Display fractional marks up to 2 decimal places.
  const formattedScore = Number.isInteger(finalScore)
    ? finalScore
    : Number(finalScore.toFixed(2));

  return (
    <main className="result-page">

      <div className="result-container">

        {/* Result heading and Back to Home button */}
        <div className="result-topbar">

          <div className="result-heading">
            <h1>Your Performance Report</h1>

            <p>
              Mock Test {mockId || ''}: here's how you performed.
            </p>
          </div>

          <button
            className="ui-btn primary home-top-button"
            onClick={() => navigate('/', { replace: true })}
          >
            ← Back to Home
          </button>

        </div>

        {/* Score card */}
        <section className="score-card">

          <div
            className="score-circle"
            style={{ '--score': `${percentage}%` }}
          >
            <div>
              <strong>{percentage}%</strong>
              <span>Score</span>
            </div>
          </div>

          <div className="score-details">

            <h3>
              {correct === total
                ? 'Excellent Work!'
                : 'Test Completed!'}
            </h3>

            <p>
              Your test has been successfully submitted.
            </p>

            <div className="marks-display">
              <strong>{formattedScore}</strong>
              <span> / {total * 4} Marks</span>
            </div>

            <p>
              Correct: +4 marks | Incorrect: -0.25 marks | Unattempted: 0 marks
            </p>

          </div>

        </section>

        {/* Overall statistics */}
        <section className="stats-grid">

          <div className="stat-card">
            <span className="stat-label">Total Questions</span>
            <strong>{total}</strong>
          </div>

          <div className="stat-card">
            <span className="stat-label">Attempted</span>
            <strong>{attempted}</strong>
          </div>

          <div className="stat-card stat-correct">
            <span className="stat-label">Correct</span>
            <strong>{correct}</strong>
          </div>

          <div className="stat-card stat-incorrect">
            <span className="stat-label">Incorrect</span>
            <strong>{incorrect}</strong>
          </div>

          <div className="stat-card">
            <span className="stat-label">Not Attempted</span>
            <strong>{notAttempted}</strong>
          </div>

          <div className="stat-card">
            <span className="stat-label">Marked for Review</span>
            <strong>{marked}</strong>
          </div>

        </section>

        {/* Overall performance */}
        <section className="analysis-card">

          <h3>Overall performance</h3>

          <Bar
            correct={correct}
            incorrect={incorrect}
            total={total}
          />

          <p className="bar-key">
            <span className="ok">
              Correct {correct}
            </span>

            <span className="bad">
              Incorrect {incorrect}
            </span>

            <span>
              Not attempted {notAttempted}
            </span>
          </p>

        </section>

        {/* Subject-wise analysis */}
        {Object.keys(subjectStats).length > 0 && (

          <section className="subject-analysis">

            <h3>Subject-wise Analysis</h3>

            <div className="subject-grid">

              {Object.entries(subjectStats).map(
                ([subject, stats]) => (

                  <div className="subject-card" key={subject}>

                    <h4>{subject}</h4>

                    <Bar {...stats} />

                    <div className="subject-stat-row">
                      <span>Total Questions</span>
                      <strong>{stats.total}</strong>
                    </div>

                    <div className="subject-stat-row">
                      <span>Attempted</span>
                      <strong>{stats.attempted}</strong>
                    </div>

                    <div className="subject-stat-row ok">
                      <span>Correct</span>
                      <strong>{stats.correct}</strong>
                    </div>

                    <div className="subject-stat-row bad">
                      <span>Incorrect</span>
                      <strong>{stats.incorrect}</strong>
                    </div>

                    <div className="subject-stat-row">
                      <span>Not Attempted</span>
                      <strong>{stats.notAttempted}</strong>
                    </div>

                  </div>

                )
              )}

            </div>

          </section>

        )}

        {/* Question-wise review */}
        <QuestionReview review={state.review} />

      </div>

    </main>
  );
};

export default Result;