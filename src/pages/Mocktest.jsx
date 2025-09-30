import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Timer from '../components/Timer';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

// subjects for dropdown
const SUBJECTS = ['Math', 'Physics', 'Chemistry'];
const DURATION_MINUTES = 90;

// Setting up the colors of the buttons.  This is the type of Bootstrap color pallete.
const getStatus = (q, answers, marked) => {
  if (marked[q._id] && answers[q._id] !== undefined)
    return { backgroundColor: 'purple', color: 'white' };
  if (marked[q._id])
    return { backgroundColor: 'orange', color: 'white' };
  if (answers[q._id] !== undefined)
    return { backgroundColor: 'green', color: 'white' };
  return { backgroundColor: 'red', color: 'white' };
};

const MockTest = () => {
  const { id } = useParams(); // useParams will be looking for the parameters in the URL (here , mock test id from url).
  const navigate = useNavigate();

  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [markedReview, setMarkedReview] = useState({});
  const [subject, setSubject] = useState('Physics');
  const [currentIndex, setCurrentIndex] = useState(0);

  // fetch questions from backend
  useEffect(() => {
    const fetchQuestions = async () => {
      try {
        const res = await fetch(`http://localhost:5000/api/mocks/${id}`);
        const data = await res.json();
        console.log("Fetched questions:", data);   // debug subject values in the console of the browser.
        setQuestions(data);
      } catch (err) {
        console.error('Error fetching questions:', err);
      }
    };
    fetchQuestions();
  }, [id]);

  // handle answer selection
  const handleAnswer = (qid, value) => {
    setAnswers({ ...answers, [qid]: value });        // qid will get the value === "value" , and answer object with key == qid will be updated.
  };

  // mark/unmark review
  const toggleMarkReview = (qid) => {
    setMarkedReview((prev) => ({ ...prev, [qid]: !prev[qid] }));
  };

  const filteredQuestions = questions.filter(
    (q) => q.subject && q.subject.toLowerCase() === subject.toLowerCase()
  ); // NOTE:    .filter()      this function seqarches through the object and return the array that meets the inside condition.

  const currentQuestion = filteredQuestions[currentIndex];

  const handleOnSubmit = () => {
    let attempted = 0;
    let correct = 0;
    questions.forEach((q) => {
      if (answers[q._id] !== undefined) {
        attempted++;
        if (answers[q._id] === q.correctAnswer) {
          correct++;
        }
      }
    });
    const marked = Object.values(markedReview).filter(Boolean).length;

    // subject wise analysis
    const subjectStats = {};
    SUBJECTS.forEach((sub) => {
      const subQuestions = questions.filter(
        (q) => q.subject && q.subject.toLowerCase() === sub.toLowerCase()
      );
      let subAttempted = 0;
      let subCorrect = 0;
      let subIncorrect = 0;

      subQuestions.forEach((q) => {
        if (answers[q._id] !== undefined) {
          subAttempted++;
          if (answers[q._id] === q.correctAnswer) {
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

    navigate('/result', {
      state: {
        total: questions.length,
        attempted,
        correct,
        marked,
        score: correct * 4,
        subjectStats,
      },
    });
  };

  const jumpToQuestion = (index) => {
    setCurrentIndex(index);
  };

  return (
    <>
      <Navbar />
      <div className="container">
        <div className="d-flex justify-content-between align-items-center">
          <h4>Subject:</h4>
          <select
            className="form-select"
            style={{ width: '200px' }}
            value={subject}
            onChange={(e) => {
              console.log(e);
              setSubject(e.target.value);
              setCurrentIndex(0);
            }}
          >
            {SUBJECTS.map((subj) => (
              <option key={subj}>{subj}</option>
            ))}
          </select>
          <Timer duration={DURATION_MINUTES} onEnd={handleOnSubmit} />
        </div>

        {currentQuestion && (
          <div className="question-card">
            <h5>
              Q{currentIndex + 1}: {currentQuestion.question}
            </h5>
            {currentQuestion.options.map((opt, idx) => (
              <div key={idx} className="form-check">
                <input
                  className="form-check-input"
                  type="radio"
                  name={`q-${currentQuestion._id}`}
                  value={opt}
                  id={`q${currentQuestion._id}-opt${idx}`}
                  checked={answers[currentQuestion._id] === opt}
                  onChange={(e) =>
                    handleAnswer(currentQuestion._id, e.target.value)
                  }
                />
                <label
                  className="form-check-label"
                  htmlFor={`q${currentQuestion._id}-opt${idx}`}
                >
                  {opt}
                </label>
              </div>
            ))}
            <div className="mt-2">
              <button
                className={`btn btn-${markedReview[currentQuestion._id] ? 'secondary' : 'warning'
                  } me-2`}
                onClick={() => toggleMarkReview(currentQuestion._id)}
              >
                {markedReview[currentQuestion._id]
                  ? 'Unmark'
                  : 'Mark for Review'}
              </button>
              <button className="btn btn-success" onClick={handleOnSubmit}>
                Submit Test
              </button>
            </div>
          </div>
        )}

        <div className="mt-4">
          <h6>Question Palette ({subject})</h6>
          <div className="d-flex flex-wrap">
            {filteredQuestions.map((q, i) => (
              <button
                key={q._id}
                className="btn btn-sm m-1" // keep btn-sm for size, m-1 for spacing
                style={getStatus(q, answers, markedReview)} // inline style
                onClick={() => jumpToQuestion(i)}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default MockTest;
