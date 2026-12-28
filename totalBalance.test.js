// Run from this folder: sh run.sh test
const { test, beforeEach, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");
const { totalBalance } = require("./sendMoney.js");

let warn, error;
beforeEach(() => {
  warn = mock.method(console, "warn", () => {});
  error = mock.method(console, "error", () => {});
});
afterEach(() => mock.restoreAll());

const balances = { checking: 12000, savings: 8000 };
const fetchBalance = async (id) => balances[id];
const down = new Error("Accounts service unavailable");
const savingsDown = async (id) => {
  if (id === "savings") throw down;
  return balances[id];
};

test("adds the balances of all the accounts", async () => {
  assert.equal(await totalBalance(["checking", "savings"], fetchBalance), 20000);
});

test("returns 0 when there are no accounts", async () => {
  assert.equal(await totalBalance([], fetchBalance), 0);
});

test("logs each account without its balance", async () => {
  await totalBalance(["checking", "savings"], fetchBalance);
  assert.deepEqual(warn.mock.calls.map((c) => c.arguments), [
    ["[totalBalance] account checking: ok"],
    ["[totalBalance] account savings: ok"],
  ]);
});

test("throws instead of returning a partial total, after logging every account", async () => {
  await assert.rejects(totalBalance(["savings", "checking"], savingsDown), (err) => {
    assert.equal(err.message, "Could not load 1 of 2 account balances");
    assert.deepEqual(err.errors, [down]);
    return true;
  });
  assert.equal(error.mock.callCount(), 1);
  assert.match(error.mock.calls[0].arguments[0], /savings: failed/);
  assert.equal(warn.mock.callCount(), 1);
});

test("a synchronous throw in fetchBalance is also logged as a failure", async () => {
  await assert.rejects(totalBalance(["checking"], () => { throw down; }), AggregateError);
  assert.equal(error.mock.callCount(), 1);
});
