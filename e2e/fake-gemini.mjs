// Stands in for the Gemini REST API so the real adapters run without a key, a network or a cost.
// Same input, same output: embeddings are hashed word counts, and answers quote the best-matching evidence.
import { createServer } from 'node:http';

const words = (text) => text.toLowerCase().match(/[a-z]{4,}/g) ?? [];

function hash(word) {
  let h = 2166136261;
  for (const c of word) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

function embed({ content, outputDimensionality = 768 }) {
  const values = new Array(outputDimensionality).fill(0);
  for (const w of words(content.parts[0].text)) values[hash(w) % outputDimensionality] += 1;
  if (values.every((v) => v === 0)) values[0] = 1;
  const length = Math.hypot(...values);
  return { values: values.map((v) => v / length) };
}

function answer(prompt) {
  const question = new Set(words(prompt.match(/USER QUESTION:\n(.*)/)?.[1] ?? ''));
  const evidence = prompt.split('RETRIEVED REPORT EVIDENCE')[1] ?? '';
  let best = { score: 0, text: 'The supplied evidence does not answer this question.' };
  for (const [, id, body] of evidence.matchAll(/\[(SRC-\d+)\] Bank: [^\n]*\n([\s\S]*?)(?=\n---\n|$)/g)) {
    for (const sentence of body.replace(/\s+/g, ' ').split(/(?<=\.)\s/)) {
      const score = new Set(words(sentence).filter((w) => question.has(w))).size;
      if (score > best.score) best = { score, text: `${sentence} [${id}]` };
    }
  }
  return best.text;
}

createServer((req, res) => {
  let raw = '';
  req.on('data', (chunk) => (raw += chunk));
  req.on('end', () => {
    const send = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    try {
      const body = JSON.parse(raw);
      if (req.url.endsWith(':batchEmbedContents')) return send(200, { embeddings: body.requests.map(embed) });
      if (req.url.endsWith(':embedContent')) return send(200, { embedding: embed(body) });
      if (req.url.endsWith(':generateContent')) {
        const text = answer(body.contents[0].parts[0].text);
        return send(200, { candidates: [{ content: { parts: [{ text }] } }] });
      }
      return send(404, { error: { message: `No fake for ${req.url}` } });
    } catch (error) {
      return send(400, { error: { message: String(error) } });
    }
  });
}).listen(8080);
