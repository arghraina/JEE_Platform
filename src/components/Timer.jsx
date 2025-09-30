// File: src/components/Timer.jsx
import React, { useEffect, useState } from 'react';

const Timer = ({ duration, onEnd }) => {
  const [time, setTime] = useState(duration * 60); // time in seconds because duration is in minutes .

  useEffect(() => {
    const interval = setInterval(() => {
      setTime(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          onEnd && onEnd();     // iif onEnd exists thene run it and it ends the task.
          return 0;
        }
        return prev - 1;     // reducing one second from the previous one.
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const formatTime = (t) => {
    const min = Math.floor(t / 60);
    const sec = t % 60;
    return `${min}:${sec < 10 ? '0' : ''}${sec}`;
  };

  return (
    <span className="badge bg-primary p-2">
      ⏱ Time Left: {formatTime(time)}
    </span>
  );
};

export default Timer;
