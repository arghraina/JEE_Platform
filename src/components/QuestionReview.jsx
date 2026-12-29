import React, { useEffect, useState } from 'react';

import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

import MathText from './MathText';

import 'katex/dist/katex.min.css';
import './MathMarkdown.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const FILTERS = ['All', 'Correct', 'Incorrect', 'Skipped'];

// Detect image-based MCQ options
const isImageOption = (option) => {
  if (typeof option !== 'string') return false;

  const value = option.trim();

  return (
    /^data:image\/(?:jpeg|png|webp);base64,/i.test(value) ||
    /^https:\/\//i.test(value) ||
    /\.(?:jpe?g|png|webp)(?:[?#].*)?$/i.test(value)
  );
};

// Detect numerical questions
const isNumericalQuestion = (q) => {
  const type = String(
    q.questionType || q.type || q.answerType || ''
  ).toLowerCase();

  return (
    ['numerical', 'numeric', 'integer'].includes(type) ||
    !Array.isArray(q.options) ||
    q.options.length === 0
  );
};

// Normalize numerical answers
const normalizeAnswer = (value) => {
  if (
    value === null ||
    value === undefined ||
    String(value).trim() === ''
  ) {
    return null;
  }

  const number = Number(String(value).trim());

  if (!Number.isFinite(number)) {
    return null;
  }

  return Math.round((number + Number.EPSILON) * 100) / 100;
};

// Check answer
const isAnswerCorrect = (q) => {
  if (
    q.selected === null ||
    q.selected === undefined ||
    String(q.selected).trim() === ''
  ) {
    return false;
  }

  if (isNumericalQuestion(q)) {
    const studentAnswer = normalizeAnswer(q.selected);
    const correctAnswer = normalizeAnswer(q.correctAnswer);

    return (
      studentAnswer !== null &&
      correctAnswer !== null &&
      studentAnswer === correctAnswer
    );
  }

  return String(q.selected) === String(q.correctAnswer);
};

// Determine question status
const statusOf = (q) => {
  if (
    q.selected === null ||
    q.selected === undefined ||
    String(q.selected).trim() === ''
  ) {
    return 'Skipped';
  }

  return isAnswerCorrect(q) ? 'Correct' : 'Incorrect';
};

// Format AI response before rendering
const formatAIContent = (content) => {
  if (!content) return '';

  let formatted = String(content)
    .replace(/\r\n/g, '\n')
    .replace(/\\\(([\s\S]*?)\\\)/g, '$$$$$1$$$$')
    .replace(/\\\[([\s\S]*?)\\\]/g, '$$$$$$1$$$$$$');

  formatted = formatted.replace(/\\([*_`#>|])/g, '$1');

  formatted = formatted.replace(/^(\s*\d+)\\\./gm, '$1.');

  formatted = formatted.replace(/^(\s*)\\-/gm, '$1-');

  formatted = formatted.replace(
    /^(\s*)(Complete Solution|Solution|Analysis of Student's Answer|Concept to Revise):\s*(.*)$/gim,
    (_, indent, heading, remainingText) => {
      return `${indent}### ${heading}\n\n${remainingText}`;
    }
  );

  return formatted.trim();
};

// Queue AI requests to avoid simultaneous API calls
const requests = new Map();

let queue = Promise.resolve();

const fetchAnalysis = (q) => {
  const key = `${q.id}:${q.selected}`;

  if (!requests.has(key)) {
    const request = queue.then(async () => {
      const res = await fetch(`${API_URL}/api/analysis`, {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json'
        },

        body: JSON.stringify({
          questionId: q.id,
          selected: q.selected
        })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'AI analysis failed');
      }

      return data.analysis;
    });

    queue = request.catch(() => {});

    request.catch(() => {
      requests.delete(key);
    });

    requests.set(key, request);
  }

  return requests.get(key);
};

// Render formatted Markdown and mathematical equations
const AIResponse = ({ content }) => {
  const formattedContent = formatAIContent(content);

  return (
    <div className="ai-markdown">
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[[rehypeKatex, { strict: 'ignore' }]]}
      >
        {formattedContent}
      </ReactMarkdown>
    </div>
  );
};

// Individual question review
const ReviewCard = ({ q, number }) => {

  const [ai, setAi] = useState({
    text: '',
    error: ''
  });

  const [attempt, setAttempt] = useState(0);

  // Solution is hidden initially
  const [showSolution, setShowSolution] = useState(false);

  const status = statusOf(q);

  const numerical = isNumericalQuestion(q);

  // Fetch AI analysis only when the student opens the solution
  useEffect(() => {

    if (!showSolution) return;

    let active = true;

    setAi({
      text: '',
      error: ''
    });

    fetchAnalysis(q).then(

      (text) => {
        if (active) {
          setAi({
            text,
            error: ''
          });
        }
      },

      (err) => {
        if (active) {
          setAi({
            text: '',
            error: err.message || 'Request failed'
          });
        }
      }

    );

    return () => {
      active = false;
    };

  }, [q, attempt, showSolution]);

  return (

    <article className="review-card">

      <div className="review-meta">

        <span>
          Q{number} · {q.subject}
          {q.marked ? ' · Marked' : ''}
        </span>

        <strong className={status.toLowerCase()}>
          {status}
        </strong>

      </div>

      {/* Pretty-printed question */}
      <div className="review-question">
        <MathText className="question-math">
          {q.question}
        </MathText>
      </div>

      {q.image && (
        <img
          className="question-image"
          src={q.image}
          alt="Question figure"
        />
      )}

      {/* Numerical question review */}
      {numerical ? (

        <div className="numerical-review">

          <div className="numerical-review-row">

            <span>Your Answer</span>

            <strong
              className={
                status === 'Correct' ? 'ok' : 'bad'
              }
            >
              {q.selected === null ||
              q.selected === undefined ||
              q.selected === ''
                ? 'Not Attempted'
                : q.selected}
            </strong>

          </div>

          <div className="numerical-review-row">

            <span>Correct Answer</span>

            <strong className="ok">
              {q.correctAnswer}
            </strong>

          </div>

        </div>

      ) : (

        /* MCQ review */
        <ul>

          {(q.options || []).map((opt, i) => {

            const right =
              String(opt) === String(q.correctAnswer);

            const mine =
              String(opt) === String(q.selected);

            const optionLetter = String.fromCharCode(65 + i);

            return (

              <li
                key={i}
                className={right ? 'right' : mine ? 'wrong' : ''}
              >

                <div className="review-option-content">

                  {isImageOption(opt) ? (

                    <div className="review-image-option">

                      <span className="option-letter">
                        {optionLetter}.
                      </span>

                      <img
                        className="option-image"
                        src={opt}
                        alt={`Option ${optionLetter}`}
                        loading="lazy"
                        style={{
                          maxWidth: 'min(100%, 280px)',
                          maxHeight: '180px',
                          objectFit: 'contain',
                          display: 'block',
                          margin: '6px 0'
                        }}
                      />

                    </div>

                  ) : (

                    <MathText className="option-math">
                      {`${optionLetter}. ${opt}`}
                    </MathText>

                  )}

                </div>

                <small>
                  {[
                    mine && 'Your answer',
                    right && 'Correct answer'
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </small>

              </li>

            );

          })}

        </ul>

      )}

      {/* Show / Hide Solution button */}
      <button
        type="button"
        className={`solution-toggle ${showSolution ? 'solution-open' : ''}`}
        onClick={() => setShowSolution((prev) => !prev)}
        aria-expanded={showSolution}
      >

        <span>
          {showSolution ? 'Hide Solution' : 'Show Solution'}
        </span>

        <span className="solution-toggle-icon">
          {showSolution ? '↑' : '↓'}
        </span>

      </button>

      {/* Collapsible solution section */}
      {showSolution && (

        <div className="solution-content">

          {q.solution && (

            <div className="stored-solution">

              <h4>Stored Solution</h4>

              <p className="review-text">
                {q.solution}
              </p>

            </div>

          )}

          {/* AI analysis */}
          <div className="ai-box">

            <b className="ai-box-title">
              Complete Solution & AI Analysis
            </b>

            {ai.text && (

              <>

                <AIResponse content={ai.text} />

                <small className="ai-disclaimer">
                  AI can make mistakes. Please verify important steps.
                </small>

              </>

            )}

            {!ai.text && !ai.error && (

              <p className="review-text">
                Preparing solution...
              </p>

            )}

            {ai.error && (

              <>

                <p className="bad" role="alert">
                  {ai.error}
                </p>

                <button
                  type="button"
                  className="ui-btn"
                  onClick={() => setAttempt((prev) => prev + 1)}
                >
                  Try Again
                </button>

              </>

            )}

          </div>

        </div>

      )}

    </article>

  );
};

// Complete question review
const QuestionReview = ({ review }) => {

  const [filter, setFilter] = useState('All');

  if (!review) {
    return (
      <p className="analysis-card">
        Give the test again to see the question-wise review.
      </p>
    );
  }

  return (

    <section className="subject-analysis">

      <h3>Complete Solutions</h3>

      <div className="subject-tabs">

        {FILTERS.map((f) => (

          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
          >
            {f}
          </button>

        ))}

      </div>

      {review.map((q, i) => (

        <div
          key={q.id}
          hidden={filter !== 'All' && statusOf(q) !== filter}
        >

          <ReviewCard
            q={q}
            number={i + 1}
          />

        </div>

      ))}

    </section>

  );

};

export default QuestionReview;