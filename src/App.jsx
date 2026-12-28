import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import MockTest from './pages/Mocktest';
import Result from './pages/Result';
import 'bootstrap/dist/css/bootstrap.min.css';
import './index.css';

const App = () => {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/mocktest/:id" element={<MockTest />} />
      <Route path="/result" element={<Result />} />
    </Routes>
  );
};

export default App;