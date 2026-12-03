import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createEmbeddings, EMBEDDING_MODEL } from './embeddings.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const KNOWLEDGE_DIR = path.resolve(__dirname, '../knowledge');
const INDEX_DIR = path.resolve(__dirname, './index');
const INDEX_FILE = path.join(INDEX_DIR, 'vectors.json');

const splitText = (text, chunkSize = 500, chunkOverlap = 50) => {
  const clean = text.replace(/\r\n/g, '\n').trim();
  if (clean.length <= chunkSize) return [clean];

  const chunks = [];
  let start = 0;

  while (start < clean.length) {
    let end = Math.min(start + chunkSize, clean.length);

    if (end < clean.length) {
      const breakPoint = Math.max(
        clean.lastIndexOf('\n\n', end),
        clean.lastIndexOf('\n', end),
        clean.lastIndexOf('. ', end),
        clean.lastIndexOf(' ', end)
      );
      if (breakPoint > start + Math.floor(chunkSize * 0.5)) {
        end = breakPoint + 1;
      }
    }

    const chunk = clean.slice(start, end).trim();
    if (chunk) chunks.push(chunk);

    if (end >= clean.length) break;
    start = Math.max(end - chunkOverlap, start + 1);
  }

  return chunks;
};

const ingest = async () => {
  const files = (await fs.readdir(KNOWLEDGE_DIR))
    .filter((f) => f.endsWith('.md'))
    .sort();

  if (files.length === 0) {
    throw new Error(`No Markdown files found in ${KNOWLEDGE_DIR}`);
  }

  const docs = [];
  for (const file of files) {
    const raw = await fs.readFile(path.join(KNOWLEDGE_DIR, file), 'utf-8');
    const chunks = splitText(raw, 500, 50);
    for (const content of chunks) {
      docs.push({ content, source: file });
    }
  }

  const embeddings = createEmbeddings();
  const vectors = await embeddings.embedDocuments(docs.map((d) => d.content));

  const records = docs.map((doc, idx) => {
    const embedding = vectors[idx];
    if (!Array.isArray(embedding) || embedding.length === 0) {
      throw new Error(`Empty embedding returned for chunk ${idx} (${doc.source})`);
    }
    return {
      content: doc.content,
      source: doc.source,
      embedding,
    };
  });

  await fs.mkdir(INDEX_DIR, { recursive: true });
  await fs.writeFile(
    INDEX_FILE,
    JSON.stringify({ model: EMBEDDING_MODEL, createdAt: new Date().toISOString(), records }),
    'utf-8'
  );

  console.log(`Ingested ${files.length} files into ${records.length} chunks -> ${INDEX_FILE}`);
};

ingest().catch((err) => {
  console.error('Ingestion failed:', err);
  process.exit(1);
});

