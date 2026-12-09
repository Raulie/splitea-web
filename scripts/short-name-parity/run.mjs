import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { shortNameAmong } from "../../src/lib/shortName.ts";

const here = dirname(fileURLToPath(import.meta.url));
const option = (name, fallback) => {
  const match = process.argv.find((argument) => argument.startsWith(`--${name}=`));
  return match ? match.slice(name.length + 3) : fallback;
};
const reference = resolve(
  option("swift", join(here, "../../../Splitea/Splitea/Models/ShortName.swift")),
);
const fuzzCount = Number(option("count", "300000"));
const shown = Number(option("show", "40"));
let seed = Number(option("seed", "20261207")) >>> 0;

const random = () => {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let value = seed;
  value = Math.imul(value ^ (value >>> 15), value | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
  return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
};
const pick = (list) => list[Math.floor(random() * list.length)];
const chance = (odds) => random() < odds;

const full = (...names) => names.map((name) => [name, null, null]);
const cases = [];
const add = (people, target = 0) => cases.push({ target, people });
const addEach = (people) => people.forEach((_, target) => add(people, target));

const EXPLICIT = [
  full("María de los Ángeles Rivera", "Luis Martínez"),
  full("Juan Carlos Pérez", "Juan Rivera"),
  full("Juan Carlos Pérez", "Juan Camilo Rivera"),
  full("María del Carmen Soto", "María de los Ángeles Vega", "María Cristina Vega"),
  full("Mari\u0301a A\u0301ngeles Soto", "MARIA Vega"),
  full("सुनील शर्मा", "सोनल वर्मा"),
  full("अमित कुमार", "अमित शर्मा", "अमित किशोर"),
  full("สมชาย กิตติ", "สมชาย กานต์"),
  full("ジュン 田中", "シュン 山田"),
  full("가은 김", "가은 강"),
  full("أحمد علي", "احمد حسن"),
  full("דָּוִד כהן", "דוד לוי"),
  full("Hans Strauß", "hans Sommer", "Hans STRAUSS"),
  full("Ana ﬁona", "Ana Flores", "Ana Fiona"),
  full("ΝΙΚΟΣ Σοφός", "Νίκος ςοφια", "νικοσ Ωμέγα"),
  full("ISIK Kaya", "ısık Demir", "İsik Kurt", "isik Koç"),
  full("Sam 🅿️arker", "Sam 2️⃣nd", "Sam 👨‍👩‍👧"),
  full("Ana\uFEFFRuiz", "Ana Soto", "Ana\u0085Vega", "Ana\u00A0Gil", "Ana\u3000Paz", "Ana\r\nLuz"),
  full("Juan (Work)", "Juan 🔥", "Juan"),
  full("Strauß Karl", "STRAUSS Maria"),
  full("\uFB01ona Ruiz", "Fiona Soto"),
  full("ΝΙΚΟΣ Παππάς", "Νίκος Γεωργίου"),
  full("Андрей Орлов", "АНДРЕИ Белов"),
  full("สมชาย กิตติ", "สมชาย ใจดี"),
  full("Sam \u{1F17F}\uFE0Farker", "Sam Lee"),
  full(null, "", "   ", "Luis"),
  [
    ["Dr. Juan Carlos Pérez Jr.", "Juan Carlos", "Pérez"],
    ["Juan Rivera", null, null],
    ["Juanito", "Juan", null],
  ],
  [
    ["山田 太郎", "太郎", "山田"],
    ["鈴木 太郎", "太郎", "鈴木"],
  ],
  [
    ["Dr. Juan Carlos Pérez Jr.", "Juan Carlos", "Pérez"],
    ["Luis Soto", null, null],
  ],
  [
    ["山田太郎", "太郎", "山田"],
    ["山田 太郎", "太郎", "山本"],
    ["太郎", null, null],
  ],
  [
    ["Ana Ruiz", " ", "Soto"],
    ["Ana Soto", "", "Ruiz"],
    ["Ana Vega", "Ana", ""],
    [null, "Ana", "Vega"],
  ],
];
EXPLICIT.forEach(addEach);

const sampled = (code, character) =>
  code < 0x3400 || !/\p{Lo}/u.test(character) || code % 16 === 0;

const sweep = (first, last) => {
  for (let code = first; code <= last; code++) {
    if (code >= 0xd800 && code <= 0xdfff) continue;
    const character = String.fromCodePoint(code);
    if (/[\p{Cn}\p{Co}]/u.test(character) || !sampled(code, character)) continue;
    const lower = character.toLowerCase();
    const upper = character.toUpperCase();
    add(full(`Ana ${character}`, "Ana Quispe"));
    add(full(`Ana ${character}\u0301\u0328`, "Ana Quispe"));
    add(full(`Ana -${character}`, "Ana Quispe"));
    add(full(`Ana ${character}x Ruiz`, `Ana ${lower}y Soto`));
    add(full(`a${character} Ruiz`, "a Soto"));
    add(full(`${character}\u0301 Ruiz`, `${character} Soto`));
    add(full(`${character} Ruiz`, `${lower} Soto`));
    add(full(`${character} Ruiz`, `${upper} Soto`));
    add(full(`Ana${character}Ruiz`, "Ana Soto"));
  }
};
sweep(0x01, 0x1ffff);
sweep(0xe0000, 0xe01ef);

const POOLS = [
  ["Juan", "juan", "JUAN", "Juán", "Jua\u0301n", "Ｊｕａｎ"],
  ["María", "Maria", "MARIA", "Mari\u0301a", "maría"],
  ["José", "Jose", "Carlos", "Camilo", "carlos", "Pérez", "Rivera", "Ángeles", "A\u0301ngeles", "angeles", "Soto"],
  ["O'Brien", "(Work)", "🔥", "1️⃣", "2nd", "II", "Jr.", "-", "&", "+1", "#1", "🅰️", "Ⓐ", "①", "½", "٣", "👨‍👩‍👧", "🇵🇷", "'", "\u0301x", "\u200B", "\u200Bx", "_x", "¿x", "٠x"],
  ["Strauß", "Strauss", "STRAUSS", "ß", "ǆon", "Ǆon", "ǅon", "ﬁona", "Fiona", "FIONA", "ŉa"],
  ["Øystein", "Oystein", "Łukasz", "Lukasz", "İlker", "Ilker", "ilker", "ılker", "Æsa", "Aesa", "Ñu", "Nu", "Đức", "Duc", "Ðuc", "Þór", "Thor", "Œuvre", "Oeuvre", "ĳs", "ijs"],
  ["Νίκος", "ΝΙΚΟΣ", "Νικος", "νικοσ", "Σοφία", "σοφια", "ς", "Ωμέγα", "ᾼδης", "ΐδα"],
  ["Андрей", "Андреи", "АНДРЕЙ", "Ёлка", "Елка", "Иван", "Йван", "ї", "і", "Ґан", "Ган"],
  ["محمد", "مُحَمَّد", "أحمد", "احمد", "علي", "آمنة", "امنة", "بن", "ال", "إبراهيم", "ابراهيم", "ي", "ى", "ة", "ه", "ـمحمد"],
  ["דוד", "דָּוִד", "שרה", "שָׂרָה", "בן"],
  ["अमित", "कुमार", "किशोर", "करण", "किरण", "शर्मा", "प्रिया", "श्री", "सिंह", "क़मर", "कमर"],
  ["สมชาย", "กิตติ", "กานต์", "เกษม", "กัน", "กน"],
  ["太郎", "山田", "が", "か", "ガク", "カク", "ジュン", "シュン", "はな", "ばな", "ぱな", "ｶﾞｸ", "ゔ", "う"],
  ["민준", "김", "민준", "김", "ᄀ"],
  ["王", "小明", "王小明", "𠮷田", "𝐉ohn", "𝒿"],
  ["বাংলা", "কি", "ক", "தமிழ்", "தி", "த", "ಕನ್ನಡ", "മലയാളം", "ກ", "កា", "မြန်", "ཀྲ"],
];
const PARTICLES = ["de", "De", "DE", "del", "la", "las", "los", "y", "Y", "van", "von", "der", "den", "da", "das", "do", "dos", "di", "dé", "Dé", "d'", "e", "bin", "al", "el", "ter", "le", "du", "des", "af", "av", "zu"];
const SEPARATORS = [" ", " ", " ", " ", " ", " ", "  ", "\t", "\u00A0", "\u3000", "\u2009", "\u0085", "\u2028", "\r\n", "\uFEFF", "\u200B"];
const BASES = ["a", "A", "e", "n", "I", "İ", "ı", "ß", "Ω", "и", "Й", "ا", "أ", "ד", "क", "श", "ก", "か", "ウ", "한", "王", "1", "٣", "①", "🅿", "👍", "-", "'", "\u200D"];
const MARKS = ["\u0301", "\u0308", "\u0327", "\u0345", "\u093C", "\u093F", "\u094D", "\u05B8", "\u05BC", "\u064E", "\u0651", "\u0654", "\u0E34", "\u0E49", "\u3099", "\u309A", "\uFE0F", "\u20E3", "\u200D", "\u200C", "\u{1F3FD}"];

const assembled = () => {
  let token = "";
  const units = 1 + Math.floor(random() * 3);
  for (let unit = 0; unit < units; unit++) {
    token += pick(BASES);
    const marks = Math.floor(random() * 3);
    for (let mark = 0; mark < marks; mark++) token += pick(MARKS);
  }
  return token;
};

const token = (pool) => {
  if (chance(0.12)) return assembled();
  if (chance(0.3)) return pick(PARTICLES);
  return pick(chance(0.6) ? pool : pick(POOLS));
};

const joined = (tokens) => {
  let text = chance(0.05) ? pick(SEPARATORS) : "";
  tokens.forEach((part, index) => {
    if (index > 0) text += pick(SEPARATORS);
    text += part;
  });
  return chance(0.05) ? text + pick(SEPARATORS) : text;
};

const person = (pool, sharedFirst) => {
  if (chance(0.02)) return [pick([null, "", " ", "\uFEFF"]), null, null];
  const count = 1 + Math.floor(random() * 4);
  const tokens = [chance(0.75) ? sharedFirst : chance(0.5) ? pick(pool) : assembled()];
  for (let index = 1; index < count; index++) tokens.push(token(pool));
  if (chance(0.5)) return [joined(tokens), null, null];
  const split = 1 + Math.floor(random() * count);
  const given = chance(0.06) ? pick(["", " ", null]) : joined(tokens.slice(0, split));
  const family = split < count ? joined(tokens.slice(split)) : pick([null, "", " "]);
  const shape = random();
  if (shape < 0.5) return [joined(tokens), given, family];
  if (shape < 0.7) return [joined(["Dr.", ...tokens, "Jr."]), given, family];
  if (shape < 0.85) return [joined([...tokens.slice(split), ...tokens.slice(0, split)]), given, family];
  if (shape < 0.95) return [tokens.join(""), given, family];
  return [null, given, family];
};

for (let index = 0; index < fuzzCount; index++) {
  const pool = pick(POOLS);
  const sharedFirst = chance(0.1) ? assembled() : pick(pool);
  const size = 1 + Math.floor(random() * 4);
  const people = [];
  for (let slot = 0; slot < size; slot++) people.push(person(pool, sharedFirst));
  add(people, Math.floor(random() * size));
}

const mine = cases.map(({ target, people }) => {
  const contacts = people.map(([fullName, givenName, familyName], index) => ({
    id: String(index),
    fullName,
    givenName,
    familyName,
  }));
  return shortNameAmong(contacts[target], contacts) ?? "";
});

const folder = mkdtempSync(join(tmpdir(), "short-name-parity-"));
let theirs;
try {
  const input = join(folder, "cases.json");
  const binary = join(folder, "parity");
  writeFileSync(input, JSON.stringify(cases));
  execFileSync(
    "xcrun",
    ["swiftc", "-O", "-parse-as-library", reference, join(here, "Harness.swift"), "-o", binary],
    { stdio: "inherit" },
  );
  theirs = JSON.parse(execFileSync(binary, [input], { maxBuffer: 1 << 30 }).toString("utf8"));
} finally {
  rmSync(folder, { recursive: true, force: true });
}

const codes = (text) =>
  Array.from(text, (character) => character.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")).join(" ");
const differences = [];
cases.forEach((entry, index) => {
  if (mine[index].normalize("NFC") !== theirs[index].normalize("NFC")) differences.push(index);
});

console.log(`${cases.length} cases, ${differences.length} differences`);
for (const index of differences.slice(0, shown)) {
  const { target, people } = cases[index];
  console.log(JSON.stringify(people[target]), "among", JSON.stringify(people));
  console.log(`  swift: ${JSON.stringify(theirs[index])} [${codes(theirs[index])}]`);
  console.log(`  web:   ${JSON.stringify(mine[index])} [${codes(mine[index])}]`);
}
process.exit(differences.length === 0 ? 0 : 1);
