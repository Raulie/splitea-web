import assert from "node:assert/strict";
import { test } from "node:test";
import { givenNameOf, shortNameAmong } from "../src/lib/shortName.ts";

const person = (
  id: string,
  fullName: string | null,
  givenName?: string | null,
  familyName?: string | null,
) => ({ id, fullName, givenName, familyName });

test("a long first name shows only its first word", () => {
  const maria = person("1", "María de los Ángeles Rivera");
  const luis = person("2", "Luis Martínez");
  assert.equal(shortNameAmong(maria, [maria, luis]), "María");
  assert.equal(shortNameAmong(luis, [maria, luis]), "Luis");
});

test("two people with the same first word get an initial", () => {
  const first = person("1", "Juan Carlos Pérez");
  const second = person("2", "Juan Rivera");
  assert.equal(shortNameAmong(first, [first, second]), "Juan C.");
  assert.equal(shortNameAmong(second, [first, second]), "Juan R.");
});

test("the same first word and initial shows two words", () => {
  const first = person("1", "Juan Carlos Pérez");
  const second = person("2", "Juan Camilo Rivera");
  assert.equal(shortNameAmong(first, [first, second]), "Juan Carlos");
  assert.equal(shortNameAmong(second, [first, second]), "Juan Camilo");
});

test("accents and case do not hide a match", () => {
  const first = person("1", "María José Soto");
  const second = person("2", "maria Vega");
  assert.equal(shortNameAmong(first, [first, second]), "María J.");
  assert.equal(shortNameAmong(second, [first, second]), "maria V.");
});

test("a single word name stays as it is", () => {
  const first = person("1", "María");
  const second = person("2", "María José Soto");
  assert.equal(shortNameAmong(first, [first, second]), "María");
  assert.equal(shortNameAmong(second, [first, second]), "María J.");
});

test("linking words are skipped for the initial", () => {
  const first = person("1", "María del Carmen Soto");
  const second = person("2", "María de los Ángeles Vega");
  assert.equal(shortNameAmong(first, [first, second]), "María C.");
  assert.equal(shortNameAmong(second, [first, second]), "María Á.");
});

test("two words keep the linking words between them", () => {
  const first = person("1", "María del Carmen Soto");
  const second = person("2", "María Cristina Vega");
  assert.equal(shortNameAmong(first, [first, second]), "María del Carmen");
  assert.equal(shortNameAmong(second, [first, second]), "María Cristina");
});

test("a name that ends in a linking word still gets an initial", () => {
  const first = person("1", "Minh Do");
  const second = person("2", "Minh Tran");
  assert.equal(shortNameAmong(first, [first, second]), "Minh D.");
});

test("a person without a name has no short name", () => {
  const unnamed = person("1", null);
  const blank = person("2", "   ");
  const luis = person("3", "Luis Martínez");
  assert.equal(shortNameAmong(unnamed, [unnamed, blank, luis]), null);
  assert.equal(shortNameAmong(blank, [unnamed, blank, luis]), null);
  assert.equal(shortNameAmong(undefined, [luis]), null);
});

test("symbols are not used as initials", () => {
  const first = person("1", "Juan (Work)");
  const second = person("2", "Juan 🔥");
  assert.equal(shortNameAmong(first, [first, second]), "Juan W.");
  assert.equal(shortNameAmong(second, [first, second]), "Juan");
});

test("the same person listed twice is not their own rival", () => {
  const maria = person("1", "María José Soto");
  assert.equal(shortNameAmong(maria, [maria, maria]), "María");
});

test("a decomposed accent still gives one initial", () => {
  const first = person("1", "Mari\u0301a A\u0301ngeles Soto");
  const second = person("2", "María Vega");
  assert.equal(shortNameAmong(first, [first, second]), "Mari\u0301a A\u0301.");
  assert.equal(shortNameAmong(second, [first, second]), "María V.");
});

test("marks outside Latin, Greek and Cyrillic are part of the name", () => {
  const pairs = [
    ["सुनील शर्मा", "सोनल वर्मा"],
    ["ジュン 田中", "シュン 山田"],
    ["أحمد علي", "احمد حسن"],
    ["דָּוִד כהן", "דוד לוי"],
  ];
  for (const [one, other] of pairs) {
    const first = person("1", one);
    const second = person("2", other);
    assert.equal(shortNameAmong(first, [first, second]), one.split(" ")[0]);
    assert.equal(shortNameAmong(second, [first, second]), other.split(" ")[0]);
  }
});

test("Greek and Cyrillic accents and case do not hide a match", () => {
  const nikos = person("1", "ΝΙΚΟΣ Παππάς");
  const other = person("2", "Νίκος Γεωργίου");
  assert.equal(shortNameAmong(nikos, [nikos, other]), "ΝΙΚΟΣ Π.");
  assert.equal(shortNameAmong(other, [nikos, other]), "Νίκος Γ.");
  const andrei = person("3", "Андрей Орлов");
  const andrey = person("4", "АНДРЕИ Белов");
  assert.equal(shortNameAmong(andrei, [andrei, andrey]), "Андрей О.");
});

test("sharp s and ligatures match their plain spellings", () => {
  const sharp = person("1", "Strauß Karl");
  const plain = person("2", "STRAUSS Maria");
  assert.equal(shortNameAmong(sharp, [sharp, plain]), "Strauß K.");
  const ligature = person("3", "\uFB01ona Ruiz");
  const fiona = person("4", "Fiona Soto");
  assert.equal(shortNameAmong(fiona, [ligature, fiona]), "Fiona S.");
});

test("an initial keeps the whole character", () => {
  const amit = person("1", "अमित कुमार");
  const other = person("2", "अमित शर्मा");
  assert.equal(shortNameAmong(amit, [amit, other]), "अमित कु.");
  assert.equal(shortNameAmong(other, [amit, other]), "अमित श.");
  const somchai = person("3", "สมชาย กิตติ");
  const rival = person("4", "สมชาย ใจดี");
  assert.equal(shortNameAmong(somchai, [somchai, rival]), "สมชาย กิ.");
  const parker = person("5", "Sam \u{1F17F}\uFE0Farker");
  const lee = person("6", "Sam Lee");
  assert.equal(shortNameAmong(parker, [parker, lee]), "Sam \u{1F17F}\uFE0F.");
});

test("every kind of space separates words and a byte order mark does not", () => {
  const soto = person("1", "Ana Soto");
  for (const space of ["\u00A0", "\u0085", "\u3000", "\t", "\r\n"]) {
    const ruiz = person("2", `Ana${space}Ruiz`);
    assert.equal(shortNameAmong(ruiz, [soto, ruiz]), "Ana R.");
  }
  const joined = person("3", "Ana\uFEFFRuiz");
  assert.equal(shortNameAmong(joined, [soto, joined]), "Ana\uFEFFRuiz");
  assert.equal(shortNameAmong(soto, [soto, joined]), "Ana");
});

test("given and family names come before the full name", () => {
  const doctor = person("1", "Dr. Juan Carlos Pérez Jr.", "Juan Carlos", "Pérez");
  const juan = person("2", "Juan Rivera", "Juan", "Rivera");
  const luis = person("3", "Luis Soto");
  assert.equal(shortNameAmong(doctor, [doctor, luis]), "Juan");
  assert.equal(shortNameAmong(doctor, [doctor, juan, luis]), "Juan C.");
  assert.equal(shortNameAmong(juan, [doctor, juan, luis]), "Juan R.");
});

test("a family name written first still comes second", () => {
  const yamada = person("1", "山田 太郎", "太郎", "山田");
  const suzuki = person("2", "鈴木 太郎", "太郎", "鈴木");
  assert.equal(shortNameAmong(yamada, [yamada, suzuki]), "太郎 山.");
  assert.equal(shortNameAmong(suzuki, [yamada, suzuki]), "太郎 鈴.");
});

test("without a given name the full name decides", () => {
  const blank = person("1", "Ana Ruiz", " ", "Soto");
  const missing = person("2", "Ana Soto", null, "Ruiz");
  const nameless = person("3", null, "Ana", "Vega");
  const everyone = [blank, missing, nameless];
  assert.equal(shortNameAmong(blank, everyone), "Ana R.");
  assert.equal(shortNameAmong(missing, everyone), "Ana S.");
  assert.equal(shortNameAmong(nameless, everyone), "Ana V.");
});

test("a chip shows the whole given name when the share has one", () => {
  const doctor = person("1", "Dr. Juan Carlos Pérez Jr.", "Juan Carlos", "Pérez");
  assert.equal(givenNameOf(doctor), "Juan Carlos");
  assert.equal(givenNameOf(person("2", "Ana Ruiz", "  Ana  María ", "Ruiz")), "Ana María");
});

test("a chip falls back to the first word of the full name", () => {
  assert.equal(givenNameOf(person("1", "Dr. Juan Carlos Pérez Jr.")), "Dr.");
  assert.equal(givenNameOf(person("2", "Mary-Anne Smith", "  ", "Smith")), "Mary-Anne");
  assert.equal(givenNameOf(person("3", "Liu", null, null)), "Liu");
  assert.equal(givenNameOf(person("4", null, null, "Soto")), null);
  assert.equal(givenNameOf(person("5", "   ")), null);
});

test("browsers without a grapheme segmenter still get whole initials", async () => {
  const intl = Intl as unknown as { Segmenter?: unknown };
  const segmenter = intl.Segmenter;
  delete intl.Segmenter;
  const fallback: typeof import("../src/lib/shortName.ts") = await import(
    "../src/lib/shortName.ts?without-segmenter"
  );
  intl.Segmenter = segmenter;
  const amit = person("1", "अमित कुमार");
  const other = person("2", "अमित शर्मा");
  const maria = person("3", "Mari\u0301a A\u0301ngeles Soto");
  const vega = person("4", "María Vega");
  const everyone = [amit, other, maria, vega];
  assert.equal(fallback.shortNameAmong(amit, everyone), "अमित कु.");
  assert.equal(fallback.shortNameAmong(maria, everyone), "Mari\u0301a A\u0301.");
  assert.equal(fallback.shortNameAmong(vega, everyone), "María V.");
});
