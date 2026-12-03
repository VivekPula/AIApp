import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { createEmbeddings } from './embeddings.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INDEX_FILE = path.resolve(__dirname, './index/vectors.json');

let cachedRecords = null;

const loadRecords = async () => {
  if (cachedRecords) return cachedRecords;
  const raw = await fs.readFile(INDEX_FILE, 'utf-8');
  const parsed = JSON.parse(raw);
  cachedRecords = parsed.records || [];
  return cachedRecords;
};

const cosineSimilarity = (a, b) => {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
};

export const retrieveDocs = async (query, k = 4) => {
  const records = await loadRecords();
  if (records.length === 0) return [];

  const embeddings = createEmbeddings();
  const queryVector = await embeddings.embedQuery(query);

  return records
    .map((record) => ({
      content: record.content,
      source: record.source,
      score: Number(cosineSimilarity(queryVector, record.embedding).toFixed(4)),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
};

