// Lightweight BiDi helper for pdfmake (spec §5.A.3).
//
// pdfmake draws inline text left-to-right. Its font engine (fontkit) reverses
// the glyphs of every "word" (a piece between spaces) that contains Hebrew,
// which fixes the letters inside a Hebrew word but leaves the *word order*
// left-to-right, attaches spaces to the wrong side and reverses numbers glued
// to Hebrew text. This helper turns a logical (typed) string into a list of
// pdfmake inline pieces in *visual* order:
//   - text is split into strong runs: R (Hebrew) and L (Latin letters/digits);
//     neutrals (spaces, punctuation) between two strong chars of the same type
//     join that run, otherwise they take the base direction (RTL);
//   - run order is reversed (base direction RTL);
//   - inside an R run the words are reversed and emitted as separate pieces
//     (fontkit then mirrors each one's letters); spaces are separate pieces;
//   - L runs (numbers, durations 03:45, ISO dates 2026-12-14, English words)
//     keep their natural left-to-right order.
// Line wrapping is done here too (on the logical text, before reordering), so
// that the first words of a paragraph land on the first visual line.

const R_RE = /[֐-׿יִ-ﭏ]/;
const L_RE = /[A-Za-z0-9À-ɏ]/;

function charType(ch) {
  if (R_RE.test(ch)) return 'R';
  if (L_RE.test(ch)) return 'L';
  return 'N';
}

const MIRROR = { '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<' };
const mirror = (s) => s.replace(/[()[\]{}<>]/g, (c) => MIRROR[c]);

export function hasHebrew(s) {
  return R_RE.test(s);
}

/** Split a single line into directional runs [{dir:'R'|'L', text}] in logical order. */
export function splitRuns(line) {
  const chars = Array.from(line);
  const types = chars.map(charType);
  const resolved = types.slice();
  for (let i = 0; i < chars.length; i++) {
    if (types[i] !== 'N') continue;
    let j = i;
    while (j < chars.length && types[j] === 'N') j++;
    const before = i > 0 ? resolved[i - 1] : null;
    const after = j < chars.length ? types[j] : null;
    const t = before && before === after ? before : 'R';
    for (let k = i; k < j; k++) resolved[k] = t;
    i = j - 1;
  }
  const runs = [];
  chars.forEach((ch, i) => {
    const dir = resolved[i];
    const last = runs[runs.length - 1];
    if (last && last.dir === dir) last.text += ch;
    else runs.push({ dir, text: ch });
  });
  return runs;
}

/** Convert one logical line into visual-order pieces (strings) for pdfmake. */
export function visualPieces(line) {
  if (!hasHebrew(line)) return [line];
  const runs = splitRuns(line).reverse();
  const pieces = [];
  for (const run of runs) {
    if (run.dir === 'L') {
      pieces.push(run.text);
      continue;
    }
    // R run: split on spaces keeping them, reverse the sequence.
    const parts = run.text.split(/( +)/).filter((p) => p !== '');
    parts.reverse();
    for (const p of parts) {
      // A word that fontkit will not mirror (no Hebrew, e.g. "-" or "?!")
      // must be mirrored by hand so it reads correctly in RTL.
      // Brackets are mirrored (RTL glyph mirroring is not done by fontkit).
      const m = mirror(p);
      pieces.push(hasHebrew(m) || m.trim() === '' ? m : Array.from(m).reverse().join(''));
    }
  }
  return pieces;
}

/**
 * Greedy word wrap on logical text.
 * @param {string} text
 * @param {number} maxWidth  available width in points
 * @param {(s: string) => number} measure  width of a string in points
 */
export function wrapLogical(text, maxWidth, measure) {
  const lines = [];
  for (const para of String(text).split('\n')) {
    const words = para.split(/ +/).filter(Boolean);
    let cur = '';
    for (const w of words) {
      const candidate = cur ? `${cur} ${w}` : w;
      if (!cur || measure(candidate) <= maxWidth) cur = candidate;
      else {
        lines.push(cur);
        cur = w;
      }
    }
    lines.push(cur);
  }
  return lines;
}

/**
 * Build a pdfmake cell/paragraph for possibly-Hebrew text.
 * Each wrapped line is a separate noWrap paragraph so pdfmake will not
 * re-wrap it in the wrong order.
 */
export function rtlText(text, { width = Infinity, measure, alignment = 'right', ...style } = {}) {
  const str = text == null ? '' : String(text);
  const m = measure || ((s) => s.length * (style.fontSize || 10) * 0.6);
  const lines = Number.isFinite(width) ? wrapLogical(str, width, m) : str.split('\n');
  const paras = lines.map((line) => ({
    text: visualPieces(line).map((p) => ({ text: p })),
    alignment,
    noWrap: true,
  }));
  if (paras.length === 1) return { ...paras[0], ...style };
  return { stack: paras, ...style };
}
