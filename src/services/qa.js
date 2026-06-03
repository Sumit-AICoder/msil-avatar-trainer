// Very small keyword-based Q&A: scores each FAQ entry against the trainee's
// transcript and returns the best match. Good enough for a demo; swap with a
// hosted LLM (Groq Llama-3.1-70B free tier is a drop-in) for real reasoning.

const STOPWORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'to', 'of', 'in', 'on',
  'for', 'and', 'or', 'with', 'do', 'does', 'did', 'how', 'what', 'when',
  'why', 'who', 'which', 'i', 'you', 'me', 'my', 'we', 'our', 'us', 'this',
  'that', 'it', 'its', 'about',
]);

function tokens(s) {
  return (s || '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !STOPWORDS.has(w));
}

export function answerQuestion(transcript, faq) {
  if (!faq || faq.length === 0 || !transcript) return null;
  const tq = tokens(transcript);
  if (tq.length === 0) return null;

  let best = null;
  let bestScore = 0;
  for (const item of faq) {
    const corpus = tokens([item.q, ...(item.keywords || [])].join(' '));
    let hits = 0;
    for (const w of tq) if (corpus.includes(w)) hits += 1;
    // Boost direct keyword matches
    if (item.keywords) {
      for (const k of item.keywords) {
        if (transcript.toLowerCase().includes(k.toLowerCase())) hits += 2;
      }
    }
    const score = hits / Math.max(1, corpus.length / 4);
    if (score > bestScore) { bestScore = score; best = item; }
  }
  if (bestScore < 0.4) return null;
  return best;
}
