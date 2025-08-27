import React from 'react';
import type { Attempt, QuestionSet } from '../../types';
import { QuestionType } from '../../types';
import Button from '../common/Button';

interface ResultsScreenProps {
  attempt: Attempt;
  questionSet: QuestionSet;
  onRestart: () => void;
}

const ResultsScreen: React.FC<ResultsScreenProps> = ({ attempt, questionSet, onRestart }) => {
  const { score, breakdown } = attempt;
  const totalQuestions = questionSet.questions.length;
  const attempted = breakdown.filter(b => b.userAnswer !== null).length;
  const correct = breakdown.filter(b => b.isCorrect).length;
  const incorrect = attempted - correct;

  return (
    <div className="w-full h-full bg-white dark:bg-gray-800 rounded-2xl shadow-2xl flex flex-col p-8 overflow-y-auto">
      <div className="flex justify-between items-start mb-6">
        <div>
          <h2 className="text-3xl font-bold text-gray-800 dark:text-gray-100">Test Results</h2>
          <p className="text-gray-600 dark:text-gray-400">Here's your performance summary for "{questionSet.meta.title}"</p>
        </div>
        <Button onClick={onRestart}>Take Another Test</Button>
      </div>

      {/* Score Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-indigo-100 dark:bg-indigo-900/50 p-6 rounded-xl text-center">
          <div className="text-4xl font-extrabold text-indigo-600 dark:text-indigo-300">{score.raw.toFixed(2)}</div>
          <div className="text-sm font-medium text-indigo-800 dark:text-indigo-200 mt-1">Total Score</div>
        </div>
        <div className="bg-green-100 dark:bg-green-900/50 p-6 rounded-xl text-center">
          <div className="text-4xl font-extrabold text-green-600 dark:text-green-300">{correct}</div>
          <div className="text-sm font-medium text-green-800 dark:text-green-200 mt-1">Correct</div>
        </div>
        <div className="bg-red-100 dark:bg-red-900/50 p-6 rounded-xl text-center">
          <div className="text-4xl font-extrabold text-red-600 dark:text-red-300">{incorrect}</div>
          <div className="text-sm font-medium text-red-800 dark:text-red-200 mt-1">Incorrect</div>
        </div>
        <div className="bg-gray-100 dark:bg-gray-700 p-6 rounded-xl text-center">
          <div className="text-4xl font-extrabold text-gray-600 dark:text-gray-300">{attempted} / {totalQuestions}</div>
          <div className="text-sm font-medium text-gray-800 dark:text-gray-200 mt-1">Attempted</div>
        </div>
      </div>

      {/* Question Breakdown */}
      <h3 className="text-2xl font-bold mb-4">Question-wise Analysis</h3>
      <div className="space-y-4">
        {questionSet.questions.map(q => {
          const result = breakdown.find(b => b.qid === q.qid);
          if (!result) return null;

          const isCorrect = result.isCorrect;
          const userAnswer = result.userAnswer;
          const correctAnswer = result.correctAnswer;
          
          let borderColor = 'border-gray-200 dark:border-gray-700';
          if(userAnswer !== null) {
              borderColor = isCorrect ? 'border-green-500' : 'border-red-500';
          }

          return (
            <div key={q.qid} className={`p-4 rounded-lg border-2 ${borderColor}`}>
              <p className="font-semibold text-lg mb-2">Q{q.qid}: {q.text}</p>
              {q.qtype === QuestionType.MCQ && (
                <div className="space-y-1 mb-2">
                    {q.options.map(opt => (
                        <p key={opt.label} className={`pl-4 ${opt.label === correctAnswer ? 'text-green-600 dark:text-green-400 font-bold' : ''}`}>
                            {opt.label}: {opt.text}
                        </p>
                    ))}
                </div>
              )}
              <div className="text-sm flex flex-wrap gap-x-6 gap-y-2 p-2 bg-gray-50 dark:bg-gray-700/50 rounded-md">
                 <p><span className="font-semibold">Your Answer: </span> 
                    <span className={isCorrect ? 'text-green-600 dark:text-green-400' : 'text-red-500 dark:text-red-400'}>
                        {userAnswer || 'Not Answered'}
                    </span>
                 </p>
                 <p><span className="font-semibold">Correct Answer: </span> 
                    <span className="text-green-600 dark:text-green-400 font-bold">{correctAnswer}</span>
                 </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ResultsScreen;
