// Run from this folder: sh run.sh test
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { paymentsReducer } = require("./sendMoney.js");

const ana = { id: 1, to: "Ana" };
const omar = { id: 2, to: "Omar" };
const mia = { id: 3, to: "Mia" };
const added = { type: "payments/added", payment: mia };

const readyState = () => ({ items: [ana, omar], status: "ready" });

test("payments/added puts the new payment at the top and keeps the rest in order", () => {
  assert.deepEqual(paymentsReducer(readyState(), added).items, [mia, ana, omar]);
});

test("payments/added returns a new state and a new items array", () => {
  const before = readyState();
  const after = paymentsReducer(before, added);
  assert.notEqual(after, before);
  assert.notEqual(after.items, before.items);
});

test("payments/added does not mutate the previous state", () => {
  const before = readyState();
  Object.freeze(before.items);
  Object.freeze(before);
  paymentsReducer(before, added);
  assert.deepEqual(before, readyState());
});

test("payments/added keeps the other state fields", () => {
  assert.equal(paymentsReducer(readyState(), added).status, "ready");
});

test("payments/added works on the initial state without leaking into it", () => {
  assert.deepEqual(paymentsReducer(undefined, added).items, [mia]);
  assert.deepEqual(paymentsReducer(undefined, { type: "@@INIT" }).items, []);
});

test("an unknown action returns the same state reference", () => {
  const before = readyState();
  assert.equal(paymentsReducer(before, { type: "unknown" }), before);
});

test("payments/added ignores a payment that is already in the list", () => {
  const before = readyState();
  assert.equal(paymentsReducer(before, { type: "payments/added", payment: { ...ana } }), before);
});

test("payments/added keeps payments without an id: they can't be compared", () => {
  const add = (state) => paymentsReducer(state, { type: "payments/added", payment: { to: "Mia" } });
  assert.equal(add(add(undefined)).items.length, 2);
});
