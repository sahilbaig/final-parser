
export enum QuestionType {
  MCQ = 'MCQ',
  TITA = 'TITA',
}

export enum QuestionStatus {
  NotVisited = 'NotVisited',
  NotAnswered = 'NotAnswered',
  Answered = 'Answered',
  MarkedForReview = 'MarkedForReview',
}

export interface Option {
  label: string;
  text: string;
}

export interface FigureRef {
  gsPath: string;
  caption: string | null;
}

export interface Question {
  qid: number;
  text: string;
  qtype: QuestionType;
  options: Option[];
  answerKey: string | null;
  passageId: number | null;
  figureRefs: FigureRef[];
  pageRef: number;
  confidence: {
    anchor: number;
    options: number;
    passageLink: number;
  };
  section?: string;
  topic?: string;
}

export interface Passage {
  passageId: number;
  title?: string;
  text: string;
  pageSpan: [number, number];
}

export interface MarkingScheme {
  mcq: { correct: number; wrong: number };
  tita: { correct: number; wrong: number };
}

export interface QuestionSet {
  uploadId: string;
  meta: {
    title: string;
    year?: number;
    sourceUrl?: string;
    status: 'processing' | 'ready' | 'error';
    totalQuestions: number;
    totalPassages: number;
    marking: MarkingScheme;
  };
  passages: Passage[];
  questions: Question[];
}

export interface Attempt {
  uploadId: string;
  userId: string;
  timer: {
    startedAt: number;
    durationSec: number;
  };
  answers: { [qid: number]: string };
  status: 'inProgress' | 'submitted';
  score: {
    raw: number;
    mcqCorrect: number;
    mcqWrong: number;
    titaCorrect: number;
  };
  breakdown: {
    qid: number;
    userAnswer: string | null;
    correctAnswer: string | null;
    isCorrect: boolean;
  }[];
}

export interface ProcessingStatus {
    status: 'processing' | 'ready' | 'error';
    pageProgress?: number;
    totalPages?: number;
    errors: string[];
    questionSet?: QuestionSet;
}