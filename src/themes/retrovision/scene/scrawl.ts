// How a person scrawls a game's name on a cassette label: quickly, from memory, and not quite right. The slips are
// generated from the name with a seeded random, so each tape always carries the same label. One or two slips at most,
// so the name stays recognisable; now and then the writer catches a mistake, crosses it out and writes it again.
import { rng } from "./tex";

export interface Scrawl {
  /** the text as written */
  text: string;
  /** if the writer caught a mistake: the words before it, and the botched word (scribbled out), then `text` */
  before?: string;
  struck?: string;
}

const VOWELS = "aeiou";
const isLetter = (c: string) => /[a-z]/i.test(c);
/** keep the case of the letter being replaced */
const like = (orig: string, rep: string) => (orig === orig.toUpperCase() && orig !== orig.toLowerCase() ? rep.toUpperCase() : rep);

/** spellings written by ear */
const BY_EAR: [RegExp, string][] = [
  [/ph/i, "f"], [/ck/i, "k"], [/c(?=[aou])/i, "k"], [/c(?=[eiy])/i, "s"], [/s(?=[aeiou])/i, "z"], [/qu/i, "kw"],
  [/ee/i, "ea"], [/ou/i, "ow"], [/x/i, "ks"], [/y$/i, "ie"], [/ight/i, "ite"], [/tion/i, "shun"], [/er\b/i, "a"],
];

const ROMAN: Record<string, string> = { "2": "II", "3": "III", "4": "IV", "5": "V", "II": "2", "III": "3", "IV": "4" };
const SPELLED: Record<string, string> = { "2": "two", "3": "three", "4": "four", "5": "five" };

type Slip = (word: string, r: () => number) => string | null;

const slips: Slip[] = [
  // a letter left out (never the first)
  (w, r) => {
    if (w.length < 5) return null;
    const i = 1 + Math.floor(r() * (w.length - 2));
    return isLetter(w[i]) ? w.slice(0, i) + w.slice(i + 1) : null;
  },
  // a letter doubled
  (w, r) => {
    if (w.length < 4) return null;
    const i = 1 + Math.floor(r() * (w.length - 1));
    return isLetter(w[i]) && w[i] !== w[i - 1] ? w.slice(0, i) + w[i] + w.slice(i) : null;
  },
  // two letters swapped
  (w, r) => {
    if (w.length < 5) return null;
    const i = 1 + Math.floor(r() * (w.length - 3));
    if (!isLetter(w[i]) || !isLetter(w[i + 1]) || w[i] === w[i + 1]) return null;
    return w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2);
  },
  // the wrong vowel
  (w, r) => {
    const at = [...w].map((c, i) => (i > 0 && VOWELS.includes(c.toLowerCase()) ? i : -1)).filter((i) => i >= 0);
    if (!at.length) return null;
    const i = at[Math.floor(r() * at.length)];
    const others = VOWELS.replace(w[i].toLowerCase(), "");
    return w.slice(0, i) + like(w[i], others[Math.floor(r() * others.length)]) + w.slice(i + 1);
  },
  // spelled the way it sounds
  (w, r) => {
    const opts = BY_EAR.filter(([re]) => re.test(w));
    if (!opts.length) return null;
    const [re, rep] = opts[Math.floor(r() * opts.length)];
    return w.replace(re, (m) => like(m[0], rep));
  },
];

/** what a person writes on the label for this game */
export function scrawl(name: string, seed: number): Scrawl {
  const r = rng(seed * 2654435761 + 17);
  const words = name.split(" ");
  // a few labels come out right
  if (r() < 0.12) return { text: name };
  // numbers: written as roman numerals, or spelled out
  const ni = words.findIndex((w) => ROMAN[w] || SPELLED[w]);
  if (ni >= 0 && r() < 0.35) {
    const w = words[ni];
    words[ni] = SPELLED[w] && r() < 0.5 ? SPELLED[w] : ROMAN[w] ?? w;
    if (r() < 0.6) return { text: words.join(" ") };
  }
  // one slip, sometimes two, in the longer words
  const candidates = words.map((w, i) => (w.replace(/[^a-z]/gi, "").length >= 4 ? i : -1)).filter((i) => i >= 0);
  if (!candidates.length) return { text: words.join(" ") };
  const nSlips = r() < 0.25 ? 2 : 1;
  const original = words.join(" ");
  for (let n = 0; n < nSlips; n++) {
    const wi = candidates[Math.floor(r() * candidates.length)];
    for (let tries = 0; tries < 6; tries++) {
      const out = slips[Math.floor(r() * slips.length)](words[wi], r);
      if (out && out !== words[wi]) {
        words[wi] = out;
        break;
      }
    }
  }
  const text = words.join(" ");
  // sometimes the writer notices, scribbles the attempt out and writes the name again (still not perfectly, maybe)
  if (text !== original && r() < 0.22) {
    const orig = original.split(" ");
    const wi = Math.max(0, words.findIndex((w, k) => w !== orig[k]));
    // the words before it, the botched word scribbled through, then the rest written again properly
    return { before: orig.slice(0, wi).join(" "), struck: words[wi], text: orig.slice(wi).join(" ") };
  }
  return { text };
}
