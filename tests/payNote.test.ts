import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { test } from "node:test";
import { asciiFold, foldedNoteName } from "../src/lib/asciiFold.ts";

const NOTE_KEYS = [
  "payNoteShareAtMerchant",
  "payNoteShareForSplit",
  "payNoteShareOfBill",
  "payNoteShareUnnamedSplit",
];

const localesDir = new URL("../src/locales/", import.meta.url);
const localeFiles = readdirSync(localesDir).filter(
  (file) => file.endsWith(".ts") && file !== "index.ts",
);
const withoutMarks = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "");

test("the share page has locale files to check", () => {
  assert.ok(localeFiles.length >= 22);
});

for (const file of localeFiles) {
  test(`${file}: payment notes keep every letter once folded to ASCII`, async () => {
    const module = await import(new URL(file, localesDir).href);
    const messages = Object.values(module)[0] as Record<string, string>;
    for (const key of NOTE_KEYS) {
      assert.equal(typeof messages[key], "string", `${key} is missing`);
      const lost = [...withoutMarks(messages[key])].filter(
        (ch) => /\p{L}/u.test(ch) && asciiFold(ch) === "",
      );
      assert.deepEqual(lost, [], `${key} loses "${lost.join("")}"`);
    }
  });
}

test("accents fold to their base letter", () => {
  assert.equal(asciiFold("Mi parte de Café Olé - enviado vía Splitea"), "Mi parte de Cafe Ole - enviado via Splitea");
});

test("Latin letters with no decomposition keep a stand-in", () => {
  assert.equal(asciiFold("mój udział - wysłano"), "moj udzial - wyslano");
  assert.equal(asciiFold("Smørrebrød Æbleskiver Straße Cœur"), "Smorrebrod AEbleskiver Strasse Coeur");
});

test("typographic punctuation folds to ASCII", () => {
  assert.equal(asciiFold("Bar – Grill — “Joe’s”"), "Bar - Grill - \"Joe's\"");
});

test("a name in another script folds to nothing", () => {
  assert.equal(foldedNoteName("ピザの夜"), "");
  assert.equal(foldedNoteName("Ресторан Прага"), "");
  assert.equal(foldedNoteName(null), "");
  assert.equal(foldedNoteName("   "), "");
});

test("a mixed name keeps its Latin part without stray spaces", () => {
  assert.equal(foldedNoteName("Café 東京 Bar"), "Cafe Bar");
  assert.equal(foldedNoteName("  Pizza night "), "Pizza night");
});
