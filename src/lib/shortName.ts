const PARTICLES = new Set([
  "de", "del", "la", "las", "los", "y", "da", "das", "do", "dos", "di", "van", "von", "der", "den",
]);

export interface NamedContact {
  id: string;
  fullName: string | null;
  givenName?: string | null;
  familyName?: string | null;
}

interface SecondWord {
  index: number;
  initial: string;
}

interface GraphemeSegmenter {
  segment(text: string): Iterable<{ segment: string }>;
}

type GraphemeSegmenterConstructor = new (
  locales?: string,
  options?: { granularity: "grapheme" },
) => GraphemeSegmenter;

const Segmenter = (Intl as unknown as { Segmenter?: GraphemeSegmenterConstructor }).Segmenter;
const graphemes = Segmenter ? new Segmenter(undefined, { granularity: "grapheme" }) : null;

const DIACRITIC_FOLDING_LIMIT = 0x510;
const EXTENDER = /^[\p{Grapheme_Extend}\u{1F3FB}-\u{1F3FF}]$/u;
const WHITESPACE = /^\p{White_Space}/u;
const LETTER_OR_NUMBER = /^[\p{Alphabetic}\p{N}]/u;
const ONE_SCALAR_CLUSTERS = /^[^\r\u0300-\u{10FFFF}]*$/u;

const codeOf = (character: string) => character.codePointAt(0) ?? 0;

function clusters(text: string): string[] {
  if (ONE_SCALAR_CLUSTERS.test(text)) return Array.from(text);
  if (graphemes) return Array.from(graphemes.segment(text), (part) => part.segment);
  return text.match(/\P{M}\p{M}*|\p{M}+/gu) ?? [];
}

function foldCase(character: string): string {
  const code = codeOf(character);
  if (code === 0x131 || (code >= 0x1c80 && code <= 0x1c88)) return character;
  return character.toLowerCase().toUpperCase().toLowerCase();
}

function fold(text: string): string {
  const characters = Array.from(text);
  let folded = "";
  let index = 0;
  while (index < characters.length) {
    let lead = characters[index++];
    const base = Array.from(lead.normalize("NFD"))[0];
    if (codeOf(base) < DIACRITIC_FOLDING_LIMIT) lead = base;
    const mapped = foldCase(lead);
    const dropsMarks = codeOf(Array.from(mapped).pop() ?? "") < DIACRITIC_FOLDING_LIMIT;
    let dropsLeadingLatinMark = !dropsMarks && mapped === lead;
    folded += mapped;
    while (index < characters.length && EXTENDER.test(characters[index])) {
      const mark = characters[index++];
      const isLeadingLatinMark = dropsLeadingLatinMark && codeOf(mark) < DIACRITIC_FOLDING_LIMIT;
      dropsLeadingLatinMark = false;
      if (!dropsMarks && !isLeadingLatinMark) folded += mark;
    }
  }
  return folded.normalize("NFC");
}

export function nameWords(name: string | null | undefined): string[] {
  const words: string[] = [];
  let word = "";
  for (const cluster of clusters(name ?? "")) {
    if (!WHITESPACE.test(cluster)) {
      word += cluster;
      continue;
    }
    if (word) words.push(word);
    word = "";
  }
  if (word) words.push(word);
  return words;
}

export function contactWords(contact: NamedContact): string[] {
  const given = nameWords(contact.givenName);
  if (given.length === 0) return nameWords(contact.fullName);
  return [...given, ...nameWords(contact.familyName)];
}

export function givenNameOf(contact: NamedContact): string | null {
  const given = nameWords(contact.givenName);
  if (given.length > 0) return given.join(" ");
  return nameWords(contact.fullName)[0] ?? null;
}

function initialOf(word: string): string | null {
  for (const cluster of clusters(word)) {
    if (LETTER_OR_NUMBER.test(cluster)) return cluster.toUpperCase();
  }
  return null;
}

function secondWord(words: string[]): SecondWord | null {
  let fallback: SecondWord | null = null;
  for (let index = 1; index < words.length; index++) {
    const initial = initialOf(words[index]);
    if (initial === null) continue;
    if (!PARTICLES.has(fold(words[index]))) return { index, initial };
    if (fallback === null) fallback = { index, initial };
  }
  return fallback;
}

export function shortName(words: string[], others: string[][]): string | null {
  if (words.length === 0) return null;
  const first = words[0];
  const firstKey = fold(first);
  const rivals = others.filter((other) => other.length > 0 && fold(other[0]) === firstKey);
  const second = secondWord(words);
  if (rivals.length === 0 || second === null) return first;
  const initialKey = fold(second.initial);
  const sharesInitial = rivals.some((rival) => {
    const theirs = secondWord(rival);
    return theirs !== null && fold(theirs.initial) === initialKey;
  });
  if (!sharesInitial) return `${first} ${second.initial}.`;
  return words.slice(0, second.index + 1).join(" ");
}

export function shortNameAmong(
  contact: NamedContact | undefined,
  contacts: readonly NamedContact[],
): string | null {
  if (!contact) return null;
  const others = contacts.filter((other) => other.id !== contact.id).map(contactWords);
  return shortName(contactWords(contact), others);
}
