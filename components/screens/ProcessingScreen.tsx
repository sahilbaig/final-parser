import React, { useState, useEffect } from 'react';
import Spinner from '../common/Spinner';

interface ProcessingScreenProps {
  uploadId: string;
}

const messages = [
  "Analyzing PDF layout...",
  "Extracting text and figures...",
  "Identifying question patterns...",
  "Grouping passage-based questions...",
  "Building your interactive exam...",
  "Almost there, finalizing the question set...",
];

const ProcessingScreen: React.FC<ProcessingScreenProps> = ({ uploadId }) => {
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setMessageIndex((prevIndex) => (prevIndex + 1) % messages.length);
    }, 2500);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center text-center p-8 bg-white dark:bg-gray-800 rounded-2xl shadow-xl">
      <Spinner size="16" />
      <h2 className="mt-8 text-2xl font-bold text-gray-800 dark:text-gray-200">
        Preparing Your Exam
      </h2>
      <p className="mt-4 text-lg text-gray-600 dark:text-gray-300 w-full max-w-md transition-opacity duration-500">
        {messages[messageIndex]}
      </p>
      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5 mt-8 max-w-md overflow-hidden">
        <div className="bg-indigo-600 h-2.5 rounded-full animate-pulse" style={{ width: '100%', animation: 'progress-indeterminate 2s infinite linear' }}></div>
      </div>
       <style>{`
        @keyframes progress-indeterminate {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(250%); }
        }
      `}</style>
      <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">
        This may take a minute, especially for scanned papers. Please don't close this tab.
      </p>
    </div>
  );
};

export default ProcessingScreen;
