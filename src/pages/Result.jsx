import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const Result = () => {
  const { state } = useLocation();
  const navigate = useNavigate();

  if (!state || !state.total) {
    return (
      <div className="container text-center mt-5">
        <h3>No result data found.</h3>
        <p>Try attempting a mock test first.</p>
        <button className="btn btn-primary mt-3" onClick={() => navigate('/')}>Go to Home</button>
      </div>
    );
  }

  const { total, attempted, marked, correct = 0, subjectStats = {} } = state;
  const notAttempted = total - attempted;

  // Debug print
  console.log("Received result state:", state);

  const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;

  return (
    <div className="container mt-4">
      <h2 className="text-center mb-4">Mock Test Result Analysis</h2>

      <div className="row text-center mb-4">
        <div className="col-md-3">
          <h5>Total Questions</h5>
          <p>{total}</p>
        </div>
        <div className="col-md-3">
          <h5>Attempted</h5>
          <p>{attempted}</p>
        </div>
        <div className="col-md-3">
          <h5>Marked for Review</h5>
          <p>{marked}</p>
        </div>
        <div className="col-md-3">
          <h5>Not Attempted</h5>
          <p>{notAttempted}</p>
        </div>
      </div>

      <div className="text-center mb-4">
        <h4>Score: {percentage || 0}%</h4>
        <div className="progress" style={{ height: '30px' }}>
          <div
            className="progress-bar"
            role="progressbar"
            style={{ width: `${percentage}%` }}
            aria-valuenow={percentage}
            aria-valuemin="0"
            aria-valuemax="100"
          >
            {percentage}%
          </div>
        </div>
        <p className="mt-3"><b>Marks:</b> {correct * 4} / {total * 4}</p>
      </div>

      <hr />
      {Object.keys(subjectStats).length > 0 && (
        <>
          <h4 className="text-center mt-4 mb-3">Subject-wise Analysis</h4>
          {Object.keys(subjectStats).map((subject) => (
            <div key={subject} className="mb-3 border rounded p-3">
              <h5>{subject.toUpperCase()}</h5>
              <div className="row text-center">
                <div className="col-sm-3">Attempted: {subjectStats[subject].attempted}</div>
                <div className="col-sm-3 text-success">Correct: {subjectStats[subject].correct}</div>
                <div className="col-sm-3 text-danger">Incorrect: {subjectStats[subject].incorrect}</div>
                <div className="col-sm-3">Unattempted: {subjectStats[subject].notAttempted}</div>
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
};

export default Result;