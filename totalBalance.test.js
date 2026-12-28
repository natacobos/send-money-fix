// Run from this folder: sh run.sh test
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { totalBalance } = require("./sendMoney.js");

function fakeLogger() {
  const lines = [];
  return { lines, info: (m) => lines.push(["info", m]), error: (m) => lines.push(["error", m]) };
}

const balances = { checking: 12000, savings: 8000 };
const fetchBalance = async (id) => balances[id];
const down = new Error("Accounts service unavailable");
const savingsDown = async (id) => {
  if (id === "savings") throw down;
  return balances[id];
};

test("adds the balances of all the accounts", async () => {
  assert.equal(await totalBalance(["checking", "savings"], fetchBalance, { logger: fakeLogger() }), 20000);
});

test("adds zero and negative (overdrawn) balances", async () => {
  const cents = { a: 0, b: -500, c: 2000 };
  assert.equal(await totalBalance(["a", "b", "c"], async (id) => cents[id], { logger: fakeLogger() }), 1500);
});

test("returns 0 when there are no accounts", async () => {
  assert.equal(await totalBalance([], fetchBalance, { logger: fakeLogger() }), 0);
});

test("logs each account without its balance", async () => {
  const logger = fakeLogger();
  await totalBalance(["checking", "savings"], fetchBalance, { logger });
  assert.deepEqual(logger.lines, [
    ["info", "[totalBalance] account checking: ok"],
    ["info", "[totalBalance] account savings: ok"],
  ]);
});

test("throws instead of returning a partial total, after logging every account", async () => {
  const logger = fakeLogger();
  await assert.rejects(totalBalance(["savings", "checking"], savingsDown, { logger }), (err) => {
    assert.equal(err.message, "Could not load 1 of 2 account balances");
    assert.deepEqual(err.errors, [down]);
    return true;
  });
  assert.deepEqual(logger.lines, [
    ["error", "[totalBalance] account savings: failed: Accounts service unavailable"],
    ["info", "[totalBalance] account checking: ok"],
  ]);
});

test("a synchronous throw in fetchBalance is also a failure", async () => {
  const logger = fakeLogger();
  await assert.rejects(totalBalance(["checking"], () => { throw down; }, { logger }), AggregateError);
  assert.equal(logger.lines[0][0], "error");
});

for (const bad of [undefined, null, "8000", NaN, Infinity, 10.5]) {
  test(`a balance of ${typeof bad} ${bad} is a failure, not part of the total`, async () => {
    await assert.rejects(totalBalance(["checking"], async () => bad, { logger: fakeLogger() }), (err) => {
      assert.ok(err.errors[0] instanceof TypeError);
      return true;
    });
  });
}

test("an account that never answers is a failure after the timeout", async () => {
  const never = () => new Promise(() => {});
  await assert.rejects(totalBalance(["checking"], never, { logger: fakeLogger(), timeoutMs: 10 }), (err) => {
    assert.equal(err.errors[0].message, "Balance request timed out after 10 ms");
    return true;
  });
});

test("the default logger writes to stderr, not stdout, and no timer keeps the process running", () => {
  const code = 'require("./sendMoney.js").totalBalance(["a"], async () => 5).then((t) => console.log(t))';
  const { stdout, stderr } = spawnSync(process.execPath, ["-e", code], { cwd: __dirname, encoding: "utf8", timeout: 4000 });
  assert.equal(stdout, "5\n");
  assert.match(stderr, /account a: ok/);
});
