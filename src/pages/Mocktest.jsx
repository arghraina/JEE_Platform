import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import Timer from '../components/Timer';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import MathText from '../components/MathText';

import { getMockQuestions } from '../services/mockService';

const SUBJECTS = ['Math', 'Physics', 'Chemistry'];
const DURATION_MINUTES = 180;
const PENDING_REFRESH_RESULT_KEY = 'jeePendingRefreshResult';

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

// Shuffle an array using Fisher-Yates
const shuffleArray = (items) => {
  const shuffled = [...items];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [shuffled[i], shuffled[j]] = [
      shuffled[j],
      shuffled[i]
    ];
  }

  return shuffled;
};

// Shuffle questions subject-wise.
// MCQs appear first, numerical questions appear at the end.
const shuffleQuestionsBySubject = (allQuestions) => {
  const result = [];
  const processedQuestions = new Set();

  SUBJECTS.forEach((subject) => {
    const subjectQuestions = allQuestions.filter(
      (q) =>
        q.subject &&
        q.subject.toLowerCase() === subject.toLowerCase()
    );

    const mcqs = subjectQuestions.filter(
      (q) => !isNumericalQuestion(q)
    );

    const numericals = subjectQuestions.filter(
      (q) => isNumericalQuestion(q)
    );

    const shuffledQuestions = [
      ...shuffleArray(mcqs),
      ...shuffleArray(numericals)
    ];

    shuffledQuestions.forEach((q) => {
      result.push(q);
      processedQuestions.add(q);
    });
  });

  // Preserve questions belonging to any additional subject.
  const otherQuestions = allQuestions.filter(
    (q) => !processedQuestions.has(q)
  );

  const otherMCQs = otherQuestions.filter(
    (q) => !isNumericalQuestion(q)
  );

  const otherNumericals = otherQuestions.filter(
    (q) => isNumericalQuestion(q)
  );

  result.push(
    ...shuffleArray(otherMCQs),
    ...shuffleArray(otherNumericals)
  );

  return result;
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

// Check candidate answer
const isAnswerCorrect = (q, selected) => {
  if (
    selected === undefined ||
    selected === null ||
    String(selected).trim() === ''
  ) {
    return false;
  }

  if (isNumericalQuestion(q)) {
    const studentAnswer = normalizeAnswer(selected);
    const correctAnswer = normalizeAnswer(q.correctAnswer);

    return (
      studentAnswer !== null &&
      correctAnswer !== null &&
      studentAnswer === correctAnswer
    );
  }

  return String(selected) === String(q.correctAnswer);
};

// Check whether a question has been answered
const isAnswered = (q, answers) => {
  const answer = answers[q._id];

  return (
    answer !== undefined &&
    answer !== null &&
    String(answer).trim() !== ''
  );
};

// Question palette status
const getStatus = (q, answers, marked) => {
  if (marked[q._id] && isAnswered(q, answers)) {
    return 'status-marked-answered';
  }

  if (marked[q._id]) {
    return 'status-marked';
  }

  if (isAnswered(q, answers)) {
    return 'status-answered';
  }

  return 'status-not-visited';
};

const MockTest = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [markedReview, setMarkedReview] = useState({});
  const [subject, setSubject] = useState('Physics');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Keep latest values accessible to the timer
  const questionsRef = useRef(questions);
  const answersRef = useRef(answers);
  const markedRef = useRef(markedReview);

  questionsRef.current = questions;
  answersRef.current = answers;
  markedRef.current = markedReview;

  const finishedRef = useRef(false);
  const navigationDoneRef = useRef(false);

  // Check whether the user is returning after confirming a refresh
  useEffect(() => {
    const pendingResult = sessionStorage.getItem(
      PENDING_REFRESH_RESULT_KEY
    );

    if (!pendingResult) return;

    try {
      const result = JSON.parse(pendingResult);

      sessionStorage.removeItem(PENDING_REFRESH_RESULT_KEY);

      finishedRef.current = true;
      navigationDoneRef.current = true;

      sessionStorage.setItem(
        'jeeLatestResult',
        JSON.stringify(result)
      );

      navigate('/result', {
        state: result,
        replace: true,
      });
    } catch (err) {
      console.error('Error restoring test result:', err);

      sessionStorage.removeItem(PENDING_REFRESH_RESULT_KEY);
    }
  }, [navigate]);

  // Fetch and shuffle questions
  useEffect(() => {
    let isMounted = true;

    const fetchQuestions = async () => {
      try {
        setLoading(true);
        setError('');

        const data = await getMockQuestions(id);

        if (isMounted) {
          // Shuffle once after fetching.
          // The order remains fixed throughout this test attempt.
          setQuestions(shuffleQuestionsBySubject(data));
        }
      } catch (err) {
        console.error('Error fetching questions:', err);

        if (isMounted) {
          setError('Unable to load questions. Please try again.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchQuestions();

    return () => {
      isMounted = false;
    };
  }, [id]);

  // Calculate and save final result
  const createResult = () => {
    const currentQuestions = questionsRef.current;
    const currentAnswers = answersRef.current;
    const currentMarked = markedRef.current;

    let attempted = 0;
    let correct = 0;

    currentQuestions.forEach((q) => {
      if (isAnswered(q, currentAnswers)) {
        attempted++;

        if (isAnswerCorrect(q, currentAnswers[q._id])) {
          correct++;
        }
      }
    });

    const incorrect = attempted - correct;

    const marked = Object.values(currentMarked).filter(Boolean).length;

    const subjectStats = {};

    SUBJECTS.forEach((sub) => {
      const subQuestions = currentQuestions.filter(
        (q) =>
          q.subject &&
          q.subject.toLowerCase() === sub.toLowerCase()
      );

      let subAttempted = 0;
      let subCorrect = 0;
      let subIncorrect = 0;

      subQuestions.forEach((q) => {
        if (isAnswered(q, currentAnswers)) {
          subAttempted++;

          if (isAnswerCorrect(q, currentAnswers[q._id])) {
            subCorrect++;
          } else {
            subIncorrect++;
          }
        }
      });

      subjectStats[sub] = {
        total: subQuestions.length,
        attempted: subAttempted,
        correct: subCorrect,
        incorrect: subIncorrect,
        notAttempted: subQuestions.length - subAttempted,
      };
    });

    // Marking scheme:
    // Correct = +4
    // Incorrect = -1
    // Not attempted = 0
    const score = (correct * 4) - (incorrect);

    return {
      mockId: id,
      total: currentQuestions.length,
      attempted,
      correct,
      incorrect,
      marked,
      score,
      subjectStats,

      review: currentQuestions.map((q) => ({
        id: q._id,
        subject: q.subject,
        question: q.question,
        options: q.options || [],
        correctAnswer: q.correctAnswer,
        solution: q.solution,
        image: q.image,

        type: q.type,
        questionType: q.questionType,
        answerType: q.answerType,

        selected: currentAnswers[q._id] ?? null,
        marked: Boolean(currentMarked[q._id]),
      })),

      completedAt: new Date().toISOString(),
    };
  };

  // Navigate to results only once
  const finalizeTest = () => {
    if (navigationDoneRef.current) return;

    finishedRef.current = true;
    navigationDoneRef.current = true;

    const result = createResult();

    sessionStorage.setItem(
      'jeeLatestResult',
      JSON.stringify(result)
    );

    const goToResult = () => {
      navigate('/result', { state: result });
    };

    if ((window.history.state?.idx ?? 0) > 0) {
      window.addEventListener('popstate', goToResult, {
        once: true
      });

      window.history.back();
    } else {
      navigate('/', { replace: true });
      goToResult();
    }
  };

  // Refresh protection
  useEffect(() => {
    if (loading || error || questions.length === 0) return;

    const handleBeforeUnload = (event) => {
      if (finishedRef.current || navigationDoneRef.current) return;

      // Save the current test result before showing browser confirmation
      const result = createResult();

      sessionStorage.setItem(
        PENDING_REFRESH_RESULT_KEY,
        JSON.stringify(result)
      );

      // Trigger the browser's native confirmation dialog
      event.preventDefault();
      event.returnValue = '';
    };

    // If the user cancels the refresh, clear the pending result
    const handleFocus = () => {
      if (!finishedRef.current && !navigationDoneRef.current) {
        sessionStorage.removeItem(PENDING_REFRESH_RESULT_KEY);
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('focus', handleFocus);
    };
  }, [loading, error, questions.length]);

  // Browser Back protection
  useEffect(() => {
    if (loading || error || questions.length === 0) return;

    finishedRef.current = false;
    navigationDoneRef.current = false;

    if (window.history.state?.jeeTestGuard !== id) {
      window.history.pushState(
        {
          ...(window.history.state || {}),
          jeeTestGuard: id,
        },
        '',
        window.location.href
      );
    }

    const handlePopState = () => {
      if (finishedRef.current) {
        finalizeTest();
        return;
      }

      const shouldEndTest = window.confirm(
        'Do you want to end this test? Your current answers will be submitted.'
      );

      if (shouldEndTest) {
        finalizeTest();
      } else {
        window.history.pushState(
          {
            ...(window.history.state || {}),
            jeeTestGuard: id,
          },
          '',
          window.location.href
        );
      }
    };

    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [id, loading, error, questions.length]);

  // Submit button and timer
  const handleOnSubmit = () => {
    if (finishedRef.current || navigationDoneRef.current) return;

    finishedRef.current = true;

    if (window.history.state?.jeeTestGuard === id) {
      window.history.back();
    } else {
      finalizeTest();
    }
  };

  // Save MCQ or numerical answer
  const handleAnswer = (qid, value) => {
    setAnswers((prev) => ({
      ...prev,
      [qid]: value,
    }));
  };

  // Remove the selected option or entered value
  const clearAnswer = (qid) => {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[qid];
      return next;
    });
  };

  // Mark for review
  const toggleMarkReview = (qid) => {
    setMarkedReview((prev) => ({
      ...prev,
      [qid]: !prev[qid],
    }));
  };

  const filteredQuestions = questions.filter(
    (q) =>
      q.subject &&
      q.subject.toLowerCase() === subject.toLowerCase()
  );

  const currentQuestion = filteredQuestions[currentIndex];

  const jumpToQuestion = (index) => {
    setCurrentIndex(index);
  };

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner-border text-primary" role="status" />
        <p>Loading your mock test...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="loading-screen">
        <div className="error-card">
          <h3>Something went wrong</h3>
          <p>{error}</p>

          <button
            className="btn btn-primary"
            onClick={() => window.location.reload()}
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="loading-screen">
        <div className="error-card">
          <h3>No questions available</h3>

          <p>
            There are no questions available for this mock test.
          </p>

          <button
            className="btn btn-primary"
            onClick={() => navigate('/')}
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="test-screen">

        <Navbar />

        <main className="test-page">

          <div className="test-header">

            <div>
              <h2>Mock Test {id}</h2>

              <p>
                {questions.filter((q) => isAnswered(q, answers)).length}
                {' '}of {questions.length} answered
              </p>
            </div>

            <Timer
              duration={DURATION_MINUTES}
              onEnd={handleOnSubmit}
            />

          </div>

          <div className="test-layout">

            <section className="question-section">

              <div className="test-toolbar">

                <div className="subject-tabs">

                  {SUBJECTS.map((subj) => (
                    <button
                      key={subj}
                      type="button"
                      aria-pressed={subject === subj}
                      onClick={() => {
                        setSubject(subj);
                        setCurrentIndex(0);
                      }}
                    >
                      {subj}
                    </button>
                  ))}

                </div>

                <div className="question-count">
                  Question {filteredQuestions.length ? currentIndex + 1 : 0}
                  {' '}of {filteredQuestions.length}
                </div>

              </div>

              {currentQuestion ? (

                <div className="question-card">

                  {/* Formatted question text */}
                  <MathText
                    className="question-math"
                  >
                    {currentQuestion.question}
                  </MathText>

                  {currentQuestion.image && (
                    <img
                      className="question-image"
                      src={currentQuestion.image}
                      alt="Question figure"
                    />
                  )}

                  {/* Numerical question */}
                  {isNumericalQuestion(currentQuestion) ? (

                    <div className="numerical-answer-section">

                      <label
                        htmlFor={`numerical-${currentQuestion._id}`}
                        className="numerical-label"
                      >
                        Enter your numerical answer:
                      </label>

                      <input
                        id={`numerical-${currentQuestion._id}`}
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="Enter your answer"
                        className="numerical-input"
                        value={answers[currentQuestion._id] ?? ''}
                        onChange={(e) =>
                          handleAnswer(
                            currentQuestion._id,
                            e.target.value
                          )
                        }
                      />

                      <small className="numerical-hint">
                        Enter your answer up to 2 decimal places.
                      </small>

                    </div>

                  ) : (

                    /* MCQ question */
                    <div className="options-list">

                      {(currentQuestion.options || []).map((opt, idx) => (

                        <label
                          key={idx}
                          className={`option-item ${
                            answers[currentQuestion._id] === opt
                              ? 'option-selected'
                              : ''
                          }`}
                        >

                          <input
                            type="radio"
                            name={`q-${currentQuestion._id}`}
                            value={opt}
                            checked={
                              answers[currentQuestion._id] === opt
                            }
                            onChange={() =>
                              handleAnswer(
                                currentQuestion._id,
                                opt
                              )
                            }
                          />

                          <span className="option-letter">
                            {String.fromCharCode(65 + idx)}
                          </span>

                          {/* Render image or formatted text option */}
                          {isImageOption(opt) ? (

                            <img
                              className="option-image"
                              src={opt}
                              alt={`Option ${String.fromCharCode(65 + idx)}`}
                              loading="lazy"
                              style={{
                                maxWidth: 'min(100%, 280px)',
                                maxHeight: '180px',
                                objectFit: 'contain',
                                display: 'block',
                                margin: '6px 0'
                              }}
                            />

                          ) : (

                            <MathText className="option-math">
                              {opt}
                            </MathText>

                          )}

                        </label>

                      ))}

                    </div>

                  )}

                  <div className="question-actions">

                    <button
                      className={`ui-btn mark ${
                        markedReview[currentQuestion._id] ? 'on' : ''
                      }`}
                      onClick={() =>
                        toggleMarkReview(currentQuestion._id)
                      }
                    >
                      {markedReview[currentQuestion._id]
                        ? 'Unmark Review'
                        : 'Mark for Review'}
                    </button>

                    <button
                      type="button"
                      className="ui-btn clear-answer"
                      disabled={!isAnswered(currentQuestion, answers)}
                      onClick={() => clearAnswer(currentQuestion._id)}
                    >
                      Clear Selection
                    </button>

                    <div className="navigation-buttons">

                      <button
                        className="ui-btn"
                        disabled={currentIndex === 0}
                        onClick={() =>
                          setCurrentIndex((prev) => prev - 1)
                        }
                      >
                        Previous
                      </button>

                      <button
                        className="ui-btn primary"
                        disabled={
                          currentIndex === filteredQuestions.length - 1
                        }
                        onClick={() =>
                          setCurrentIndex((prev) => prev + 1)
                        }
                      >
                        Next
                      </button>

                    </div>

                  </div>

                </div>

              ) : (

                <div className="question-card empty-question">
                  <h4>No questions in this subject.</h4>
                  <p>Choose another subject to continue.</p>
                </div>

              )}

            </section>

            {/* Question Palette */}
            <aside className="palette-section">

              <h5>Question Palette</h5>

              <p className="palette-subtitle">
                {subject}
              </p>

              <div className="question-palette">

                {filteredQuestions.map((q, index) => (

                  <button
                    key={q._id}
                    className={`palette-button ${
                      getStatus(q, answers, markedReview)
                    } ${
                      currentIndex === index
                        ? 'palette-active'
                        : ''
                    }`}
                    onClick={() => jumpToQuestion(index)}
                  >
                    {index + 1}
                  </button>

                ))}

              </div>

              <div className="palette-legend">

                <div>
                  <span className="legend-dot status-answered" />
                  Answered
                </div>

                <div>
                  <span className="legend-dot status-not-visited" />
                  Not Answered
                </div>

                <div>
                  <span className="legend-dot status-marked" />
                  Marked for Review
                </div>

                <div>
                  <span className="legend-dot status-marked-answered" />
                  Answered & Marked
                </div>

              </div>

              <button
                className="ui-btn submit"
                onClick={handleOnSubmit}
              >
                Submit Test
              </button>

            </aside>

          </div>

        </main>

        <Footer />

      </div>
    </>
  );
};

export default MockTest;