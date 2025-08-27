import React, { useState, useEffect, useCallback, useMemo } from 'react';
import type { Attempt, Question, QuestionSet, Option } from '../../types';
import { QuestionStatus, QuestionType } from '../../types';
import { DEFAULT_EXAM_DURATION_SEC, STATUS_COLORS } from '../../constants';
import Button from '../common/Button';
import { getHintForQuestion } from '../../services/geminiService';
import Spinner from '../common/Spinner';

interface ExamScreenProps {
  questionSet: QuestionSet;
  onSubmit: (attempt: Attempt) => void;
}

const ExamScreen: React.FC<ExamScreenProps> = ({ questionSet, onSubmit }) => {
  const [currentQid, setCurrentQid] = useState(1);
  const [answers, setAnswers] = useState<{ [qid: number]: string }>({});
  const [statuses, setStatuses] = useState<{ [qid: number]: QuestionStatus }>({});
  const [timeLeft, setTimeLeft] = useState(DEFAULT_EXAM_DURATION_SEC);
  const [startTime] = useState(() => Date.now());
  const [isPaused, setIsPaused] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [isHintLoading, setIsHintLoading] = useState(false);

  const currentQuestion = useMemo(() => {
    return questionSet.questions.find(q => q.qid === currentQid) as Question;
  }, [currentQid, questionSet.questions]);
  
  const sections = useMemo(() => {
    const allSections = questionSet.questions.map(q => q.section).filter(Boolean) as string[];
    return [...new Set(allSections)];
  }, [questionSet.questions]);

  const getInitialStatuses = useCallback(() => {
    const initial: { [qid: number]: QuestionStatus } = {};
    questionSet.questions.forEach(q => {
      initial[q.qid] = QuestionStatus.NotVisited;
    });
    return initial;
  }, [questionSet.questions]);

  // Load state from localStorage on mount
  useEffect(() => {
    try {
      const savedState = localStorage.getItem(`attempt-${questionSet.uploadId}`);
      const initialStatuses = getInitialStatuses();

      if (savedState) {
        const { savedAnswers, savedStatuses, savedTimeLeft, savedQid } = JSON.parse(savedState);
        setAnswers(savedAnswers || {});
        setStatuses({ ...initialStatuses, ...savedStatuses });
        setTimeLeft(savedTimeLeft || DEFAULT_EXAM_DURATION_SEC);
        setCurrentQid(savedQid || 1);
      } else {
        setStatuses(initialStatuses);
      }
    } catch (error) {
      console.error("Failed to load saved state", error);
      setStatuses(getInitialStatuses());
    }
  }, [questionSet.uploadId, getInitialStatuses]);

  // Save state to localStorage on change
  useEffect(() => {
    if(isPaused) return;
    const stateToSave = {
      savedAnswers: answers,
      savedStatuses: statuses,
      savedTimeLeft: timeLeft,
      savedQid: currentQid,
    };
    localStorage.setItem(`attempt-${questionSet.uploadId}`, JSON.stringify(stateToSave));
  }, [answers, statuses, timeLeft, currentQid, questionSet.uploadId, isPaused]);

  // Timer countdown
  useEffect(() => {
    if (isPaused || timeLeft <= 0) {
      if(timeLeft <= 0) handleSubmit(true);
      return;
    }
    const timerId = setInterval(() => {
      setTimeLeft(prevTime => prevTime - 1);
    }, 1000);
    return () => clearInterval(timerId);
  }, [timeLeft, isPaused]);

  // Update status when visiting a question
  useEffect(() => {
    if (statuses[currentQid] === QuestionStatus.NotVisited) {
      setStatuses(prev => ({ ...prev, [currentQid]: QuestionStatus.NotAnswered }));
    }
  }, [currentQid, statuses]);

  const handleAnswerChange = (qid: number, answer: string) => {
    setAnswers(prev => ({ ...prev, [qid]: answer }));
    if (answer.trim() !== '') {
      if (statuses[qid] !== QuestionStatus.MarkedForReview) {
        setStatuses(prev => ({ ...prev, [qid]: QuestionStatus.Answered }));
      }
    } else {
       if (statuses[qid] !== QuestionStatus.MarkedForReview) {
        setStatuses(prev => ({ ...prev, [qid]: QuestionStatus.NotAnswered }));
       }
    }
  };
  
  const handleGetHint = async () => {
    setIsHintLoading(true);
    setHint(null);
    try {
        const generatedHint = await getHintForQuestion(currentQuestion);
        setHint(generatedHint);
    } catch (error) {
        console.error("Failed to get hint:", error);
        setHint("Sorry, couldn't generate a hint right now.");
    } finally {
        setIsHintLoading(false);
    }
  };

  const handleMarkForReview = () => {
    setStatuses(prev => ({ ...prev, [currentQid]: QuestionStatus.MarkedForReview }));
    handleNavigation('next');
  };

  const handleClearResponse = () => {
    const newAnswers = { ...answers };
    delete newAnswers[currentQid];
    setAnswers(newAnswers);
    setStatuses(prev => ({ ...prev, [currentQid]: QuestionStatus.NotAnswered }));
  };

  const handleNavigation = (direction: 'next' | 'prev' | number) => {
    let nextQid = currentQid;
    if (direction === 'next') {
      if (currentQid < questionSet.questions.length) {
        nextQid = currentQid + 1;
      }
    } else if (direction === 'prev') {
      if (currentQid > 1) {
        nextQid = currentQid - 1;
      }
    } else {
      nextQid = direction;
    }
    
    if (nextQid !== currentQid) {
        setCurrentQid(nextQid);
        setHint(null);
        setIsHintLoading(false);
    }
  };
  
  const handleSectionClick = (section: string) => {
    const firstQuestionInSection = questionSet.questions.find(q => q.section === section);
    if (firstQuestionInSection) {
      handleNavigation(firstQuestionInSection.qid);
    }
  };

  const handleSubmit = useCallback((isAutoSubmit = false) => {
    if (!isAutoSubmit && !window.confirm("Are you sure you want to submit the exam?")) return;

    try {
      localStorage.removeItem(`attempt-${questionSet.uploadId}`);
      
      let score = 0;
      let mcqCorrect = 0;
      let mcqWrong = 0;
      let titaCorrect = 0;
      
      const breakdown: Attempt['breakdown'] = [];

      questionSet.questions.forEach(q => {
        const userAnswer = answers[q.qid]?.trim() || null;
        const correctAnswer = q.answerKey;
        let isCorrect = false;

        if (userAnswer) {
          isCorrect = userAnswer.toLowerCase() === correctAnswer?.toLowerCase();
          const marking = q.qtype === QuestionType.MCQ ? questionSet.meta.marking.mcq : questionSet.meta.marking.tita;
          if (isCorrect) {
              score += marking.correct;
              if (q.qtype === QuestionType.MCQ) mcqCorrect++; else titaCorrect++;
          } else {
              score += marking.wrong;
              if (q.qtype === QuestionType.MCQ) mcqWrong++;
          }
        }
        breakdown.push({ qid: q.qid, userAnswer, correctAnswer, isCorrect });
      });

      const attempt: Attempt = {
        uploadId: questionSet.uploadId,
        userId: 'mock-user-id',
        timer: { startedAt: startTime, durationSec: DEFAULT_EXAM_DURATION_SEC - timeLeft },
        answers,
        status: 'submitted',
        score: { raw: score, mcqCorrect, mcqWrong, titaCorrect },
        breakdown,
      };
      onSubmit(attempt);
    } catch (error) {
        console.error("Failed to submit exam:", error);
        alert(`An error occurred during submission: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }, [answers, onSubmit, questionSet, startTime, timeLeft]);

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600).toString().padStart(2, '0');
    const m = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  const currentPassage = currentQuestion?.passageId 
    ? questionSet.passages.find(p => p.passageId === currentQuestion.passageId) 
    : null;

  return (
    <div className="w-full h-full bg-white dark:bg-gray-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden relative">
      {isPaused && (
        <div className="absolute inset-0 bg-black/70 z-50 flex flex-col items-center justify-center backdrop-blur-sm">
            <h2 className="text-4xl font-bold text-white mb-4">Test Paused</h2>
            <Button onClick={() => setIsPaused(false)}>Resume Test</Button>
        </div>
      )}
      {/* Header */}
      <header className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
        <h2 className="text-xl font-bold">{questionSet.meta.title}</h2>
        <div className="flex items-center gap-4">
          <Button variant="secondary" onClick={() => setIsPaused(true)}>Pause Test</Button>
          <div className="text-lg font-mono bg-gray-100 dark:bg-gray-900 px-4 py-2 rounded-lg">
            ⏰ {formatTime(timeLeft)}
          </div>
          <Button variant="danger" onClick={() => handleSubmit(false)}>Submit Test</Button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Main Content */}
        <main className="flex-1 flex flex-col p-6 overflow-y-auto">
          {/* Question Header */}
          <div className="flex justify-between items-start mb-4">
            <div>
              <h3 className="text-2xl font-semibold">Question {currentQid}</h3>
              {currentQuestion.topic && (
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  Topic: <span className="font-semibold">{currentQuestion.topic}</span>
                </p>
              )}
            </div>
            <span className={`px-3 py-1 text-sm font-medium rounded-full self-center ${currentQuestion.qtype === QuestionType.MCQ ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' : 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'}`}>
              {currentQuestion.qtype}
            </span>
          </div>

          <div className="flex-1 flex gap-6">
            {/* Passage View (if exists) */}
            {currentPassage && (
              <div className="w-1/2 bg-gray-50 dark:bg-gray-900 p-4 rounded-lg overflow-y-auto custom-scrollbar">
                 <h4 className="font-bold text-lg mb-2">{currentPassage.title}</h4>
                 <p className="whitespace-pre-wrap text-gray-700 dark:text-gray-300 leading-relaxed">{currentPassage.text}</p>
              </div>
            )}

            {/* Question View */}
            <div className={`flex-1 flex flex-col ${!currentPassage ? 'w-full' : 'w-1/2'}`}>
              <p className="text-lg mb-4 whitespace-pre-wrap">{currentQuestion.text}</p>
              
              {currentQuestion.figureRefs.map((fig, index) => (
                <img key={index} src={fig.gsPath} alt={fig.caption || `Figure for question ${currentQid}`} className="my-4 rounded-lg border border-gray-200 dark:border-gray-700 max-w-full h-auto" />
              ))}
              
              {/* Options/Input */}
              <div className="space-y-4">
                {currentQuestion.qtype === QuestionType.MCQ ? (
                  currentQuestion.options.map((opt: Option) => (
                    <label key={opt.label} className="flex items-center p-4 rounded-lg border-2 border-gray-200 dark:border-gray-700 cursor-pointer has-[:checked]:bg-indigo-50 has-[:checked]:border-indigo-400 dark:has-[:checked]:bg-indigo-900/50 dark:has-[:checked]:border-indigo-600 transition-colors">
                      <input 
                        type="radio" 
                        name={`q${currentQid}`}
                        value={opt.label}
                        checked={answers[currentQid] === opt.label}
                        onChange={(e) => handleAnswerChange(currentQid, e.target.value)}
                        className="h-5 w-5 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="ml-4 text-gray-800 dark:text-gray-200">{opt.text}</span>
                    </label>
                  ))
                ) : (
                  <input
                    type="text"
                    value={answers[currentQid] || ''}
                    onChange={(e) => handleAnswerChange(currentQid, e.target.value)}
                    placeholder="Type your answer here"
                    className="w-full p-4 text-lg border-2 border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                )}
              </div>
              
               {/* Hint Section */}
               <div className="mt-6">
                  <Button variant="secondary" size="sm" onClick={handleGetHint} disabled={isHintLoading}>
                      {isHintLoading ? <Spinner size="4" /> : '💡 Get Hint'}
                  </Button>
                  {(isHintLoading || hint) && (
                      <div className="mt-4 p-4 bg-yellow-50 dark:bg-yellow-900/50 border-l-4 border-yellow-400 text-yellow-800 dark:text-yellow-200 rounded-r-lg">
                          {isHintLoading ? 'Generating a hint for you...' : hint}
                      </div>
                  )}
               </div>

            </div>
          </div>
          
          {/* Action Buttons */}
          <div className="mt-auto pt-6 flex justify-between items-center border-t border-gray-200 dark:border-gray-700">
            <div>
              <Button onClick={handleMarkForReview} variant="secondary">Mark for Review & Next</Button>
              <Button onClick={handleClearResponse} variant="secondary" className="ml-4">Clear Response</Button>
            </div>
            <div className="flex gap-4">
              <Button onClick={() => handleNavigation('prev')} disabled={currentQid === 1}>Previous</Button>
              <Button onClick={() => handleNavigation('next')} disabled={currentQid === questionSet.questions.length}>Save & Next</Button>
            </div>
          </div>
        </main>
        
        {/* Navigator */}
        <aside className="w-80 border-l border-gray-200 dark:border-gray-700 p-6 flex flex-col overflow-y-auto">
          <div className="mb-4">
             <h3 className="text-lg font-semibold mb-2">Sections</h3>
             <div className="flex flex-wrap gap-2">
                {sections.map(sec => (
                    <button 
                        key={sec} 
                        onClick={() => handleSectionClick(sec)}
                        className="px-3 py-1 text-sm font-medium rounded-full bg-gray-200 dark:bg-gray-700 hover:bg-indigo-100 dark:hover:bg-indigo-900 transition-colors">
                        {sec}
                    </button>
                ))}
             </div>
          </div>
          <h3 className="text-lg font-semibold mb-4">Question Palette</h3>
          <div className="grid grid-cols-5 gap-3">
            {questionSet.questions.map(q => {
              const status = statuses[q.qid] || QuestionStatus.NotVisited;
              const colorInfo = STATUS_COLORS[status];
              return (
                <button 
                  key={q.qid}
                  onClick={() => handleNavigation(q.qid)}
                  className={`h-12 w-12 rounded-lg flex items-center justify-center font-bold text-lg ring-2 ring-offset-2 dark:ring-offset-gray-800 transition-transform transform hover:scale-110 ${colorInfo.bg} ${colorInfo.text} ${q.qid === currentQid ? colorInfo.ring : 'ring-transparent'}`}
                  aria-label={`Go to question ${q.qid}, status: ${status}`}
                >
                  {q.qid}
                </button>
              );
            })}
          </div>
          <div className="mt-auto space-y-3 pt-6 border-t border-gray-200 dark:border-gray-700">
             {Object.entries(STATUS_COLORS).map(([status, colors]) => (
                <div key={status} className="flex items-center gap-3">
                    <div className={`h-6 w-6 rounded-md ${colors.bg}`}></div>
                    <span className="text-sm">{status.replace(/([A-Z])/g, ' $1').trim()}</span>
                </div>
             ))}
          </div>
        </aside>
      </div>
       <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 8px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background-color: #a8a29e; border-radius: 20px; border: 3px solid transparent; background-clip: content-box; }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb { background-color: #57534e; }
       `}</style>
    </div>
  );
};

export default ExamScreen;