import { GoogleGenerativeAIEmbeddings } from '@langchain/google-genai';

export const EMBEDDING_MODEL = 'gemini-embedding-001';

export const createEmbeddings = () => {
  if (!process.env.GOOGLE_API_KEY) {
    throw new Error('GOOGLE_API_KEY is not set');
  }

  return new GoogleGenerativeAIEmbeddings({
    apiKey: process.env.GOOGLE_API_KEY,
    model: EMBEDDING_MODEL,
  });
};

