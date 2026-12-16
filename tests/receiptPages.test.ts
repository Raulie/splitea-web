import assert from "node:assert/strict";
import { test } from "node:test";
import { receiptMime, receiptPages } from "../src/lib/receiptPages.ts";

test("a photo is one page that is its own cover", () => {
  const file = receiptPages("QUJD", "image/jpeg");
  assert.ok(file);
  assert.equal(file.isPdf, false);
  assert.equal(file.cover(), "data:image/jpeg;base64,QUJD");
  assert.equal(file.coverStatus(), "ready");
  assert.deepEqual(file.pages(), [{ tiles: ["data:image/jpeg;base64,QUJD"], pointWidth: null }]);
  assert.equal(file.pagesDone(), true);
});

test("the type is read without its parameters or its case", () => {
  assert.equal(receiptMime("Application/PDF; charset=binary"), "application/pdf");
  assert.equal(receiptPages("QUJD", " IMAGE/PNG ")?.cover(), "data:image/png;base64,QUJD");
});

test("a type the page cannot show gives nothing", () => {
  assert.equal(receiptPages("QUJD", "text/html"), null);
  assert.equal(receiptPages("QUJD", "image/svg+xml"), null);
});

test("the same receipt is read once", () => {
  assert.equal(receiptPages("QUJD", "image/jpeg"), receiptPages("QUJD", "image/jpeg"));
});
