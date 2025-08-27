import { GoogleGenAI, Type } from "@google/genai";
import type { Question, QuestionSet } from '../types';

// Lazily initialize the AI client to prevent startup errors.
let ai: GoogleGenAI | null = null;

const getGenAIClient = () => {
  // FIX: Switched from a hardcoded API key in `config.ts` to using the `process.env.API_KEY` environment variable. This aligns with security best practices and resolves the TypeScript comparison error.
  if (!process.env.API_KEY) {
    // This error will be caught by the handler in App.tsx and shown as an alert.
    throw new Error('The API_KEY environment variable must be set.');
  }
  if (!ai) {
    ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }
  return ai;
};

const responseSchema = {
    type: Type.OBJECT,
    properties: {
        meta: {
            type: Type.OBJECT,
            properties: {
                title: { type: Type.STRING, description: "Inferred title of the exam paper, e.g., 'CAT 2023 Slot 1'." },
                year: { type: Type.INTEGER, description: "Inferred year of the exam paper.", nullable: true },
            },
            required: ["title"],
        },
        passages: {
            type: Type.ARRAY,
            description: "List of all reading comprehension passages.",
            items: {
                type: Type.OBJECT,
                properties: {
                    passageId: { type: Type.INTEGER, description: "Unique sequential ID for the passage, starting from 1." },
                    text: { type: Type.STRING, description: "The full text of the passage." },
                },
                required: ["passageId", "text"],
            },
        },
        questions: {
            type: Type.ARRAY,
            description: "List of all questions parsed from the paper.",
            items: {
                type: Type.OBJECT,
                properties: {
                    qid: { type: Type.INTEGER, description: "Unique sequential ID for the question, starting from 1." },
                    text: { type: Type.STRING, description: "The full text of the question stem." },
                    qtype: { type: Type.STRING, enum: ['MCQ', 'TITA'], description: "'MCQ' for multiple choice, 'TITA' for type-in-the-answer." },
                    section: { type: Type.STRING, description: "The exam section (e.g., 'VARC', 'DILR', 'QA').", nullable: true },
                    topic: { type: Type.STRING, description: "The specific topic of the question (e.g., 'Algebra', 'Para Jumbles').", nullable: true },
                    options: {
                        type: Type.ARRAY,
                        description: "List of options for MCQ questions. Empty for TITA questions.",
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                label: { type: Type.STRING, description: "The option label (e.g., 'A', 'B')." },
                                text: { type: Type.STRING, description: "The full text of the option." },
                            },
                            required: ["label", "text"],
                        },
                    },
                    answerKey: { type: Type.STRING, description: "The label of the correct option (e.g., 'B'). Null if not available.", nullable: true },
                    passageId: { type: Type.INTEGER, description: "The ID of the associated passage, if any. Null otherwise.", nullable: true },
                },
                required: ["qid", "text", "qtype", "options"],
            },
        },
    },
    required: ["meta", "passages", "questions"],
};


const buildPrompt = (pdfText: string): string => {
    return `You are an expert AI system designed to parse text extracted from CAT (Common Admission Test) exam papers. Your task is to analyze the provided text and convert it into a structured JSON format that strictly adheres to the provided schema.

Follow these rules precisely:
1.  **Identify Questions:** Questions are usually numbered (e.g., '1.', 'Q1.', 'Question 1.').
2.  **Determine Question Type:**
    *   If a question has multiple-choice options (e.g., '(A)', 'B.', 'C)'), classify it as 'MCQ'.
    *   If a question has no options and expects a typed answer, classify it as 'TITA' (Type In The Answer).
3.  **Identify Section and Topic:** Based on the question's content, identify its exam section ('VARC', 'DILR', or 'QA') and a specific topic (e.g., 'Geometry', 'Reading Comprehension', 'Logical Reasoning', 'Data Interpretation').
4.  **Extract Options:** For MCQs, extract the label (A, B, C, D) and the full text for each option. The options list must be empty for TITA questions.
5.  **Identify Passages:** Long blocks of text that are followed by a group of questions are reading comprehension passages. Group them and assign a unique sequential \`passageId\` starting from 1. Associate the subsequent questions with this \`passageId\`.
6.  **Assign IDs:** Assign sequential \`qid\` (starting from 1) to questions and \`passageId\` (starting from 1) to passages.
7.  **Metadata:** Infer the paper's title and year if possible from the text. Otherwise, use a generic title like 'CAT Practice Paper'.
8.  **Answer Keys:** Do not invent answers. If an answer key section is not explicitly present in the text, set \`answerKey\` to \`null\` for all questions.
9.  **Output JSON:** Structure your entire output according to the provided JSON schema. Do not include any other text or explanation outside of the JSON object.

Here is the text extracted from the PDF:
---
${pdfText}
---
`;
}

export const parsePdfContentWithGemini = async (pdfText: string, uploadId: string): Promise<QuestionSet> => {
    const aiClient = getGenAIClient(); // This will throw an error if the API key is missing.
    const prompt = buildPrompt(pdfText);

    const response = await aiClient.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: responseSchema,
        },
    });

    const jsonText = response.text.trim();
    const parsedData = JSON.parse(jsonText);

    // Post-process to create a valid QuestionSet object
    const finalQuestionSet: QuestionSet = {
        uploadId: uploadId,
        meta: {
            title: parsedData.meta.title || 'CAT Practice Paper',
            year: parsedData.meta.year,
            status: 'ready',
            totalQuestions: parsedData.questions.length,
            totalPassages: parsedData.passages.length,
            marking: {
                mcq: { correct: 3, wrong: -1 },
                tita: { correct: 3, wrong: 0 },
            },
        },
        passages: parsedData.passages.map((p: any) => ({
             ...p,
             pageSpan: [1,1] // Cannot determine page span from raw text
        })),
        questions: parsedData.questions.map((q: any) => ({
            ...q,
            figureRefs: [],
            pageRef: 1, // Cannot determine page ref from raw text
            confidence: { anchor: 0.9, options: 0.9, passageLink: 0.9 },
        })),
    };

    return finalQuestionSet;
};

export const getHintForQuestion = async (question: Question): Promise<string> => {
    const aiClient = getGenAIClient();
    const prompt = `The user is solving the following CAT exam question:
---
Question: "${question.text}"
${question.qtype === 'MCQ' ? `Options: ${question.options.map(o => `(${o.label}) ${o.text}`).join(', ')}` : ''}
---
Provide a subtle, one-sentence hint to guide the user towards the correct approach. Do not give away the answer. For example, if it's a math problem, suggest a relevant formula or concept. If it's a reading comprehension question, point to a specific part of the passage to re-read. The hint should be encouraging and brief.`;

    const response = await aiClient.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
    });
    
    return response.text.trim();
}