// Run from this folder: sh run.sh test
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { asyncHandler, withTimeout } = require("./sendMoney.js");

const tick = () => new Promise((resolve) => setImmediate(resolve));

// Runs a wrapped handler and returns the arguments of every next() call.
async function run(handler, req = {}, res = {}) {
  const calls = [];
  await asyncHandler(handler)(req, res, (...args) => calls.push(args));
  return calls;
}

// Errors that must reach next() untouched, so the middleware can read their type, status, etc.
const down = new Error("Payment service unavailable");
const badRequest = Object.assign(new Error("Invalid amount"), { status: 400 });
const plainObject = { status: 503, message: "down" };
const passedThrough = {
  "rejects after waiting": [async () => { await tick(); throw down; }, down],
  "rejects before any await": [async () => { throw down; }, down],
  "throws synchronously (not async)": [() => { throw down; }, down],
  "returns a rejected promise (not async)": [() => Promise.reject(down), down],
  "rejects with an error that has a status": [async () => { throw badRequest; }, badRequest],
  "rejects with a plain object": [async () => { throw plainObject; }, plainObject],
};
for (const [name, [handler, expected]] of Object.entries(passedThrough)) {
  test(`asyncHandler: handler ${name} -> next gets that same error, once`, async () => {
    const calls = await run(handler);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].length, 1);
    assert.equal(calls[0][0], expected);
  });
}

// Values Express would not treat as an error.
for (const value of [undefined, null, 0, "", "route", "router"]) {
  test(`asyncHandler: handler rejects with ${JSON.stringify(value)} -> next gets a real Error`, async () => {
    const calls = await run(async () => { throw value; });
    assert.equal(calls.length, 1);
    assert.ok(calls[0][0] instanceof Error);
    assert.equal(calls[0][0].cause, value);
  });
}

test("asyncHandler: a successful handler gets req and res, and next is not called", async () => {
  const req = { body: { cents: 500 } };
  const res = {};
  const calls = await run(async (rq, rs) => { await tick(); rs.sent = rq.body.cents; }, req, res);
  assert.equal(res.sent, 500);
  assert.deepEqual(calls, []);
});

test("asyncHandler: a handler can still call next() itself", async () => {
  assert.deepEqual(await run(async (req, res, next) => next()), [[]]);
});

test("asyncHandler: a handler that is not a function fails when the route is defined", () => {
  for (const bad of [undefined, null, "handler", {}]) {
    assert.throws(() => asyncHandler(bad), TypeError);
  }
});

test("POST /transfers with the payment service down answers 500 Something went wrong", async () => {
  const answer = await new Promise((resolve) => {
    const res = { status(code) { this.code = code; return this; }, json(body) { resolve({ code: this.code, body }); } };
    const errorMiddleware = (err, req, response) => response.status(500).json({ error: "Something went wrong" });
    const route = asyncHandler(async () => { await tick(); throw down; });
    route({}, res, (err) => errorMiddleware(err, {}, res));
  });
  assert.deepEqual(answer, { code: 500, body: { error: "Something went wrong" } });
});

test("asyncHandler: a service that never answers reaches next when the route uses withTimeout", async () => {
  const calls = await run(async () => { await withTimeout(new Promise(() => {}), 10, "Payment service"); });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0].message, "Payment service timed out after 10 ms");
});

test("withTimeout: passes on the result or the error when it arrives in time", async () => {
  assert.equal(await withTimeout(Promise.resolve("done"), 1000), "done");
  await assert.rejects(withTimeout(Promise.reject(down), 1000), down);
});
