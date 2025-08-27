import { parsePdfContentWithGemini } from "./geminiService";
import type { QuestionSet } from "../types";

declare const pdfjsLib: any;

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs`;

async function extractTextFromPdf(file: File): Promise<string> {
  const fileReader = new FileReader();

  return new Promise((resolve, reject) => {
    fileReader.onload = async (event) => {
      if (!event.target?.result) {
        return reject(new Error("Failed to read file"));
      }
      try {
        const typedarray = new Uint8Array(event.target.result as ArrayBuffer);
        const pdf = await pdfjsLib.getDocument(typedarray).promise;
        let fullText = "";

        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items
            .map((item: any) => item.str)
            .join(" ");
          fullText += pageText + "\n\n"; // Add page breaks
        }
        resolve(fullText);
      } catch (error) {
        reject(error);
      }
    };

    fileReader.onerror = (error) => {
      console.log("file upload error", error);
      reject(error);
    };

    fileReader.readAsArrayBuffer(file);
  });
}

export const processPdf = async (file: File): Promise<QuestionSet> => {
  console.log(`Extracting text from: ${file.name}`);
  const pdfText = await extractTextFromPdf(file);

  const MAX_TEXT_LENGTH = 150000;
  const truncatedText = pdfText.substring(0, MAX_TEXT_LENGTH);

  if (pdfText.length > MAX_TEXT_LENGTH) {
    console.warn(`PDF text was truncated to ${MAX_TEXT_LENGTH} characters.`);
  }

  console.log("Sending extracted text to Gemini for parsing...");
  const uploadId = `gen-${Date.now()}`;

  const questionSet = await parsePdfContentWithGemini(truncatedText, uploadId);

  try {
    localStorage.setItem("questionSet", JSON.stringify(questionSet));
    console.log("QuestionSet stored in localStorage.");
  } catch (err) {
    console.error("Failed to store questionSet:", err);
  }

  console.log(questionSet);
  return questionSet;
};
