// Pre-processes text before it is handed to a TTS engine so acronyms are
// pronounced correctly and the cadence feels less robotic. Browser
// SpeechSynthesis APIs do not reliably support SSML, so we rely on plain
// text — spaces and full-stops between letters force the engine to spell
// the acronym instead of trying (and usually failing) to syllabify it.

// Acronyms expanded to their full English form (preferred — most natural)
const EXPANSIONS = {
  MSIL: 'Maruti Suzuki India',
  MSFL: 'Maruti Suzuki Finance',
  ARAI: 'A.R.A.I.',
  NCAP: 'N.CAP',
  DMS: 'D.M.S.',
  RC: 'R.C.',
  PDF: 'P.D.F.',
  ID: 'I.D.',
  AC: 'A.C.',
  ABS: 'A.B.S.',
  AGS: 'A.G.S.',
  LED: 'L.E.D.',
  '5S': 'five S',
  CNG: 'C.N.G.',
  EV: 'E.V.',
};

// Variant codes that should be spelled when they appear in slide scripts.
const VARIANT_FIX = [
  [/\bLXi\b/g, 'L X i'],
  [/\bVXi\b/g, 'V X i'],
  [/\bZXi\+\b/g, 'Z X i plus'],
  [/\bZXi\b/g, 'Z X i'],
];

export function humanizeForTts(text) {
  if (!text) return '';
  let out = text;

  // Expand known acronyms (word-boundary, case-sensitive uppercase form).
  for (const [acronym, replacement] of Object.entries(EXPANSIONS)) {
    const re = new RegExp(`\\b${acronym.replace(/[+]/g, '\\+')}\\b`, 'g');
    out = out.replace(re, replacement);
  }
  for (const [re, rep] of VARIANT_FIX) out = out.replace(re, rep);

  // Add a brief pause after common opening interjections so the avatar
  // doesn't bulldoze straight into the sentence.
  out = out.replace(
    /^(Namaste|Hello|Welcome|Alright|Good|Now|So|Coming up next|Sure)\b(?![,.])/i,
    '$1,',
  );

  // Insert a light pause before contrastive connectors for more natural rhythm.
  out = out.replace(/\b(however|but|because|so that)\b/gi, ', $1');

  // Symbols → words
  out = out
    .replace(/₹\s?(\d[\d,]*)/g, 'rupees $1')
    .replace(/\bkm\/l\b/gi, 'kilometers per liter')
    .replace(/\bkm\b/gi, 'kilometers')
    .replace(/&/g, ' and ');

  // Collapse accidental double-spaces from the substitutions above.
  out = out.replace(/\s{2,}/g, ' ').replace(/\s,/g, ',');
  return out;
}
