import assert from "node:assert/strict";
import { test } from "node:test";
import { uniformItemRate } from "../src/lib/moneyMath.ts";

const items = (rows: [number, number | null][]) =>
  rows.map(([price, tax], index) => ({
    id: String(index),
    itemDescription: `Item ${index}`,
    price,
    tax,
  })) as Parameters<typeof uniformItemRate>[0];

test("one rate on every item shows once", () => {
  assert.equal(uniformItemRate(items([[22, 11.5], [12, 11.5]])), 11.5);
});

test("food taxed and drinks untaxed keeps the row badges", () => {
  assert.equal(uniformItemRate(items([[39, 11.5], [11, 0], [1, 0]])), null);
  assert.equal(uniformItemRate(items([[39, 11.5], [11, null]])), null);
});

test("mixed rates keep the row badges", () => {
  assert.equal(uniformItemRate(items([[22, 7], [12, 11.5]])), null);
});

test("free lines are ignored", () => {
  assert.equal(uniformItemRate(items([[22, 11.5], [0, null], [0, 0]])), 11.5);
});

test("a discount counts like any other line", () => {
  assert.equal(uniformItemRate(items([[22, 11.5], [-2, 11.5]])), 11.5);
  assert.equal(uniformItemRate(items([[22, 11.5], [-2, 0]])), null);
});

test("an untaxed or empty receipt has no rate", () => {
  assert.equal(uniformItemRate(items([[22, 0], [12, null]])), null);
  assert.equal(uniformItemRate([]), null);
});
