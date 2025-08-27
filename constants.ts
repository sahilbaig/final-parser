
import { QuestionStatus } from './types';

export const DEFAULT_EXAM_DURATION_SEC = 3 * 60 * 60; // 3 hours

export const STATUS_COLORS: Record<QuestionStatus, { bg: string, text: string, ring: string }> = {
  [QuestionStatus.NotVisited]: { bg: 'bg-gray-200 dark:bg-gray-700', text: 'text-gray-800 dark:text-gray-200', ring: 'ring-gray-300 dark:ring-gray-600' },
  [QuestionStatus.NotAnswered]: { bg: 'bg-red-200 dark:bg-red-800', text: 'text-red-800 dark:text-red-200', ring: 'ring-red-400 dark:ring-red-600' },
  [QuestionStatus.Answered]: { bg: 'bg-green-200 dark:bg-green-800', text: 'text-green-800 dark:text-green-200', ring: 'ring-green-400 dark:ring-green-600' },
  [QuestionStatus.MarkedForReview]: { bg: 'bg-purple-200 dark:bg-purple-800', text: 'text-purple-800 dark:text-purple-200', ring: 'ring-purple-400 dark:ring-purple-600' },
};
