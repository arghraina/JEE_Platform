import React from 'react';
import { Link } from 'react-router-dom';
import styles from './pages css/Home.module.css';

const Home = () => {
  return (
    <div className="bg-dark text-light min-vh-100 d-flex flex-column justify-content-center align-items-center">
      <div className={`text-center mt-5`}>
        <h1 className={`${styles.container}`}>Welcome to the JEE Mock Test Platform</h1>
        <p className={`h5 ${styles.para1}`}>
          JEE is the journey of ups and downs but all it takes is Trust...
        </p>
        <p>Choose a mock test to begin:</p>
        <div className="d-flex flex-column gap-3 mt-3">
          {/* Each button goes to /mocktest/:id */}
          <Link to="/mocktest/1" className="btn btn-primary">Mock Test 1</Link>    {/* here the /mocktest/1 , shows the question paper with mockId == 1. */}
          <Link to="/mocktest/2" className="btn btn-success">Mock Test 2</Link>
          <Link to="/mocktest/3" className="btn btn-warning">Mock Test 3</Link>
        </div>
      </div>
    </div>
  );
};

export default Home;
