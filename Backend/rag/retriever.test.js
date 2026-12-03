import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { retrieveDocs } from './retriever.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const cases = [
  {
    question: 'How long does standard shipping take and what does it cost?',
    expectedSource: 'shipping_policy.md',
  },
  {
    question: 'Do you ship internationally and how long does it take?',
    expectedSource: 'shipping_policy.md',
  },
  {
    question: 'What is your 30-day return policy and what items are non-returnable?',
    expectedSource: 'return_and_refund_policy.md',
  },
  {
    question: 'How many business days does a refund take after return inspection?',
    expectedSource: 'return_and_refund_policy.md',
  },
  {
    question: 'Can I cancel my order after it has already shipped?',
    expectedSource: 'cancellation_policy.md',
  },
  {
    question: 'What order statuses allow cancellation?',
    expectedSource: 'cancellation_policy.md',
  },
  {
    question: 'Do you accept Apple Pay or cash on delivery?',
    expectedSource: 'payment_faq.md',
  },
  {
    question: 'Why do I see a temporary pending charge after a failed payment?',
    expectedSource: 'payment_faq.md',
  },
  {
    question: 'How do I reset my forgotten password or delete my account?',
    expectedSource: 'account_help.md',
  },
  {
    question: 'What should I do if I received a damaged item or notice a duplicate charge?',
    expectedSource: 'when_to_contact_a_human.md',
  },
];

const run = async () => {
  let passed = 0;

  for (let i = 0; i < cases.length; i += 1) {
    const { question, expectedSource } = cases[i];
    const results = await retrieveDocs(question, 4);
    const sources = results.map((r) => r.source);
    const hit = sources.includes(expectedSource);
    if (hit) passed += 1;

    const top = results[0];
    console.log(
      `${hit ? 'PASS' : 'FAIL'} [${i + 1}/10] "${question}" | expected: ${expectedSource} | top: ${top?.source} (${top?.score})`
    );
  }

  console.log(`\nScore: ${passed}/${cases.length} passed`);
  if (passed < 8) {
    process.exit(1);
  }
};

run().catch((err) => {
  console.error('Retriever test failed:', err);
  process.exit(1);
});
