import React, { useEffect, useRef, useState } from 'react';

const Timer = ({ duration, onEnd }) => {
  const [time, setTime] = useState(duration * 60);
  const onEndRef = useRef(onEnd);

  // Always use the latest callback.
  useEffect(() => {
    onEndRef.current = onEnd;
  }, [onEnd]);

  useEffect(() => {
    const interval = setInterval(() => {
      setTime((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          onEndRef.current?.();
          return 0;
        }

        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const formatTime = (seconds) => {
    const min = Math.floor(seconds / 60);
    const sec = seconds % 60;

    return `${min}:${sec.toString().padStart(2, '0')}`;
  };

  return (
    <div className={`timer-badge ${time <= 60 ? 'timer-warning' : ''}`}>
      <span>⏱</span>
      <span>Time Left: {formatTime(time)}</span>
    </div>
  );
};

export default Timer;