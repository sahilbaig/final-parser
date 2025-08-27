import React, { useState, useCallback, useRef } from 'react';
import Button from '../common/Button';

interface UploadScreenProps {
  onFileUpload: (file: File) => void;
}

const UploadScreen: React.FC<UploadScreenProps> = ({ onFileUpload }) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onFileUpload(file);
    }
  };

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type === 'application/pdf') {
      onFileUpload(file);
    } else {
      alert('Please drop a PDF file.');
    }
  }, [onFileUpload]);

  const handleButtonClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="w-full max-w-2xl text-center">
      <div
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className={`bg-white dark:bg-gray-800 p-10 border-4 border-dashed rounded-2xl transition-all duration-300 ${
          isDragging ? 'border-indigo-500 scale-105' : 'border-gray-300 dark:border-gray-600'
        }`}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept="application/pdf"
          className="hidden"
          aria-label="Upload PDF file"
        />
        <svg
          className="mx-auto h-20 w-20 text-gray-400 dark:text-gray-500 mb-4"
          stroke="currentColor"
          fill="none"
          viewBox="0 0 48 48"
          aria-hidden="true"
        >
          <path
            d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-200">Drop your CAT PDF here</h2>
        <p className="text-gray-500 dark:text-gray-400 mt-2">or</p>
        <Button onClick={handleButtonClick} className="mt-4">
          Select File
        </Button>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-6">
          Your file will be processed securely. We respect your privacy.
        </p>
      </div>
    </div>
  );
};

export default UploadScreen;
