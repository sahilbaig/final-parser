import React, { useState } from "react";
import type { Attempt, QuestionSet } from "./types";
import UploadScreen from "./components/screens/UploadScreen";
import ProcessingScreen from "./components/screens/ProcessingScreen";
import ExamScreen from "./components/screens/ExamScreen";
import ResultsScreen from "./components/screens/ResultsScreen";
import { processPdf } from "./services/pdfParser";

type AppState = "upload" | "processing" | "exam" | "results";

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>("upload");
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [questionSet, setQuestionSet] = useState<QuestionSet | null>(null);
  const [finalAttempt, setFinalAttempt] = useState<Attempt | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = async (file: File) => {
    setAppState("processing");
    setError(null);
    try {
      console.log("file being processed", file);
      const parsedQuestionSet = await processPdf(file);
      console.log("parsed question set returned after processing PDF");
      setQuestionSet(parsedQuestionSet);
      setUploadId(parsedQuestionSet.uploadId);
      setAppState("exam");
      console.log(
        "exam state set to starting the exam (Possible states [exam , processing , upload, result ])"
      );
    } catch (err) {
      console.error("Processing failed", err);
      const errorMessage =
        err instanceof Error
          ? err.message
          : "An unknown error occurred during processing.";
      setError(errorMessage);
      alert(`PDF Processing failed: ${errorMessage}`);
      setAppState("upload");
    }
  };

  const handleExamSubmit = (attempt: Attempt) => {
    setFinalAttempt(attempt);
    setAppState("results");
  };

  const handleRestart = () => {
    setUploadId(null);
    setQuestionSet(null);
    setFinalAttempt(null);
    setError(null);
    setAppState("upload");
  };

  const renderContent = () => {
    switch (appState) {
      case "upload":
        return <UploadScreen onFileUpload={handleFileUpload} />;
      case "processing":
        return <ProcessingScreen uploadId={uploadId || ""} />;
      case "exam":
        return questionSet ? (
          <ExamScreen questionSet={questionSet} onSubmit={handleExamSubmit} />
        ) : (
          <div>Loading Exam...</div>
        );
      case "results":
        return finalAttempt && questionSet ? (
          <ResultsScreen
            attempt={finalAttempt}
            questionSet={questionSet}
            onRestart={handleRestart}
          />
        ) : (
          <div>Loading Results...</div>
        );
      default:
        return <UploadScreen onFileUpload={handleFileUpload} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gray-50 dark:bg-gray-900 transition-colors duration-300">
      <header className="w-full max-w-7xl text-center mb-8">
        <h1 className="text-4xl font-bold text-indigo-600 dark:text-indigo-400">
          📝 CAT Exam AI Preparer
        </h1>
        <p className="text-gray-600 dark:text-gray-300 mt-2">
          Upload any CAT PDF and start your mock exam in seconds.
        </p>
      </header>
      <main className="w-full max-w-7xl h-[80vh] flex items-center justify-center">
        {renderContent()}
      </main>
    </div>
  );
};

export default App;
