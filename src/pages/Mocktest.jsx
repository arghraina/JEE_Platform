import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Timer from '../components/Timer';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { getMockQuestions } from '../services/mockService';

const SUBJECTS = ['Math', 'Physics', 'Chemistry'];
const DURATION_MINUTES = 1;

const getStatus = (q, answers, marked) => {
  if (marked[q._id] && answers[q._id] !== undefined)
    return 'status-marked-answered';

  if (marked[q._id])
    return 'status-marked';

  if (answers[q._id] !== undefined)
    return 'status-answered';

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

  // Refs ensure that the timer always uses the latest answers.
  const questionsRef = useRef(questions);
  const answersRef = useRef(answers);
  const markedRef = useRef(markedReview);

  questionsRef.current = questions;
  answersRef.current = answers;
  markedRef.current = markedReview;

  const finishedRef = useRef(false);
  const navigationDoneRef = useRef(false);

  // Fetch questions.
  useEffect(() => {
    let isMounted = true;

    const fetchQuestions = async () => {
      try {
        setLoading(true);
        setError('');

        const data = await getMockQuestions(id);

        if (isMounted) {
          setQuestions(data);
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

  // Calculate and save the final result.
  const createResult = () => {
    const currentQuestions = questionsRef.current;
    const currentAnswers = answersRef.current;
    const currentMarked = markedRef.current;

    let attempted = 0;
    let correct = 0;

    currentQuestions.forEach((q) => {
      if (currentAnswers[q._id] !== undefined) {
        attempted++;

        if (currentAnswers[q._id] === q.correctAnswer) {
          correct++;
        }
      }
    });

    const marked = Object.values(currentMarked).filter(Boolean).length;

    const subjectStats = {};

    SUBJECTS.forEach((sub) => {
      const subQuestions = currentQuestions.filter(
        (q) => q.subject &&
          q.subject.toLowerCase() === sub.toLowerCase()
      );

      let subAttempted = 0;
      let subCorrect = 0;
      let subIncorrect = 0;

      subQuestions.forEach((q) => {
        if (currentAnswers[q._id] !== undefined) {
          subAttempted++;

          if (currentAnswers[q._id] === q.correctAnswer) {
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

    return {
      mockId: id,
      total: currentQuestions.length,
      attempted,
      correct,
      marked,
      score: correct * 4,
      subjectStats,
      review: currentQuestions.map((q) => ({
        id: q._id,
        subject: q.subject,
        question: q.question,
        options: q.options,
        correctAnswer: q.correctAnswer,
        solution: q.solution,
        selected: currentAnswers[q._id] ?? null,
        marked: Boolean(currentMarked[q._id]),
      })),
      completedAt: new Date().toISOString(),
    };
  };

  // Navigate to results only once.
  const finalizeTest = () => {
    if (navigationDoneRef.current) return;

    finishedRef.current = true;
    navigationDoneRef.current = true;

    const result = createResult();

    // Preserve the latest result for page refresh.
    sessionStorage.setItem('jeeLatestResult', JSON.stringify(result));

    // Leave no test entry ahead of the result, so Forward stays disabled.
    const goToResult = () => navigate('/result', { state: result });

    if ((window.history.state?.idx ?? 0) > 0) {
      // Step back to Home, then push Result. The push erases forward history.
      window.addEventListener('popstate', goToResult, { once: true });
      window.history.back();
    } else {
      // Test was opened directly by URL: put Home underneath the result.
      navigate('/', { replace: true });
      goToResult();
    }
  };

  // Browser Back protection while the test is active.
  useEffect(() => {
    if (loading || error || questions.length === 0) return;

    finishedRef.current = false;
    navigationDoneRef.current = false;

    // Add a duplicate history entry as a back-navigation guard.
    // This check also avoids adding it twice in React StrictMode.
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
      // If the user submitted the test or the timer ended,
      // this is the intentional history.back() call.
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
        // User cancelled: restore the guard entry.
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

  // Submit button and timer both use this function.
  const handleOnSubmit = () => {
    if (finishedRef.current || navigationDoneRef.current) return;

    finishedRef.current = true;

    // Remove the extra guard entry first.
    // The popstate handler will then open the results.
    if (window.history.state?.jeeTestGuard === id) {
      window.history.back();
    } else {
      finalizeTest();
    }
  };

  const handleAnswer = (qid, value) => {
    setAnswers((prev) => ({
      ...prev,
      [qid]: value,
    }));
  };

  const toggleMarkReview = (qid) => {
    setMarkedReview((prev) => ({
      ...prev,
      [qid]: !prev[qid],
    }));
  };

  const filteredQuestions = questions.filter(
    (q) => q.subject &&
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
          <p>There are no questions available for this mock test.</p>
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
            <p>{Object.keys(answers).length} of {questions.length} answered</p>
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
                Question {filteredQuestions.length ? currentIndex + 1 : 0} of {filteredQuestions.length}
              </div>
            </div>

            {currentQuestion ? (
              <div className="question-card">
                <h4>{currentQuestion.question}</h4>

                <div className="options-list">
                  {currentQuestion.options.map((opt, idx) => (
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
                        checked={answers[currentQuestion._id] === opt}
                        onChange={() =>
                          handleAnswer(currentQuestion._id, opt)
                        }
                      />

                      <span className="option-letter">
                        {String.fromCharCode(65 + idx)}
                      </span>

                      <span>{opt}</span>
                    </label>
                  ))}
                </div>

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
                      disabled={currentIndex === filteredQuestions.length - 1}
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

          <aside className="palette-section">
            <h5>Question Palette</h5>
            <p className="palette-subtitle">{subject}</p>

            <div className="question-palette">
              {filteredQuestions.map((q, index) => (
                <button
                  key={q._id}
                  className={`palette-button ${
                    getStatus(q, answers, markedReview)
                  } ${
                    currentIndex === index ? 'palette-active' : ''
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