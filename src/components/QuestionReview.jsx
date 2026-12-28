import React, { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const FILTERS = ['All', 'Correct', 'Incorrect', 'Skipped'];

const statusOf = (q) => {
  if (q.selected === null) return 'Skipped';
  return q.selected === q.correctAnswer ? 'Correct' : 'Incorrect';
};

// One request at a time, and each question is requested only once.
const requests = new Map();
let queue = Promise.resolve();

const fetchAnalysis = (q) => {
  const key = `${q.id}:${q.selected}`;
  if (!requests.has(key)) {
    const request = queue.then(async () => {
      const res = await fetch(`${API_URL}/api/analysis`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId: q.id, selected: q.selected }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      return data.analysis;
    });
    queue = request.catch(() => {});
    request.catch(() => requests.delete(key));
    requests.set(key, request);
  }
  return requests.get(key);
};

const ReviewCard = ({ q, number }) => {
  const [ai, setAi] = useState({ text: '', error: '' });
  const [attempt, setAttempt] = useState(0);
  const status = statusOf(q);

  useEffect(() => {
    let active = true;
    setAi({ text: '', error: '' });
    fetchAnalysis(q).then(
      (text) => active && setAi({ text, error: '' }),
      (err) => active && setAi({ text: '', error: err.message || 'Request failed' })
    );
    return () => {
      active = false;
    };
  }, [q, attempt]);

  return (
    <article className="review-card">
      <div className="review-meta">
        <span>Q{number} · {q.subject}{q.marked ? ' · Marked' : ''}</span>
        <strong className={status.toLowerCase()}>{status}</strong>
      </div>
      <h4>{q.question}</h4>
      <ul>
        {q.options.map((opt, i) => {
          const right = opt === q.correctAnswer;
          const mine = opt === q.selected;
          return (
            <li key={i} className={right ? 'right' : mine ? 'wrong' : ''}>
              <span>{String.fromCharCode(65 + i)}. {opt}</span>
              <small>{[mine && 'Your answer', right && 'Correct answer'].filter(Boolean).join(' · ')}</small>
            </li>
          );
        })}
      </ul>
      {q.solution && <p className="review-text"><b>Solution: </b>{q.solution}</p>}
      <div className="ai-box">
        <b>Complete solution & AI analysis</b>
        {ai.text && (
          <>
            <p className="review-text">{ai.text}</p>
            <small>AI can make mistakes. Please verify important steps.</small>
          </>
        )}
        {!ai.text && !ai.error && <p className="review-text">Preparing solution...</p>}
        {ai.error && (
          <>
            <p className="bad" role="alert">{ai.error}</p>
            <button type="button" className="ui-btn" onClick={() => setAttempt(attempt + 1)}>
              Try again
            </button>
          </>
        )}
      </div>
    </article>
  );
};

const QuestionReview = ({ review }) => {
  const [filter, setFilter] = useState('All');

  if (!review) return <p className="analysis-card">Give the test again to see the question-wise review.</p>;

  return (
    <section className="subject-analysis">
      <h3>Complete solutions</h3>
      <div className="subject-tabs">
        {FILTERS.map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {f}
          </button>
        ))}
      </div>
      {/* Cards are hidden, not removed, so loaded solutions survive filtering. */}
      {review.map((q, i) => (
        <div key={q.id} hidden={filter !== 'All' && statusOf(q) !== filter}>
          <ReviewCard q={q} number={i + 1} />
        </div>
      ))}
    </section>
  );
};

export default QuestionReview;