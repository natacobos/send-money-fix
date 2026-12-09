// Checks the three fixes. Do not edit this folder. Run from the repository folder: sh check/check.sh
const { paymentsReducer, totalBalance, asyncHandler } = require("../sendMoney.js");

process.on("unhandledRejection", () => {});
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function checkReducer() {
  const items = [{ id: 2, to: "Ana", cents: 2000 }, { id: 1, to: "Omar", cents: 1500 }];
  const before = Object.freeze({ items: Object.freeze([...items]), status: "ready" });
  const after = paymentsReducer(before, { type: "payments/added", payment: { id: 3, to: "Mia", cents: 500 } });
  const again = paymentsReducer(after, { type: "payments/added", payment: { id: 4, to: "Liam", cents: 100 } });
  return after !== before && after.items !== before.items && before.items.length === 2 &&
    after.items.map((p) => p.id).join() === "3,2,1" && after.status === "ready" &&
    again.items.map((p) => p.id).join() === "4,3,2,1" && after.items.length === 3 &&
    paymentsReducer(after, { type: "other" }) === after;
}

async function checkTotal() {
  const balances = { a: 12000, b: 8000, c: 1, d: 0 };
  const delays = { a: 40, b: 10, c: 25, d: 5 };
  const fetchBalance = (id) => wait(delays[id]).then(() => balances[id]);
  return (await totalBalance(["a", "b", "c", "d"], fetchBalance)) === 20001 &&
    (await totalBalance([], fetchBalance)) === 0 &&
    (await totalBalance(["b"], fetchBalance)) === 8000;
}

async function checkAsyncHandler() {
  const calls = [];
  const next = (err) => calls.push(err);
  const asyncError = new Error("async");
  const syncError = new Error("sync");
  asyncHandler(async () => { await wait(5); throw asyncError; })({}, {}, next);
  asyncHandler(async () => { throw asyncError; })({}, {}, next);
  asyncHandler(() => { throw syncError; })({}, {}, next);
  let sent = false;
  asyncHandler(async (req, res) => { await wait(5); res.sent = true; sent = true; })({}, {}, next);
  await wait(60);
  return sent && calls.length === 3 && calls.filter((e) => e === asyncError).length === 2 && calls.includes(syncError);
}

const cases = { 1: checkReducer, 2: checkTotal, 3: checkAsyncHandler };
cases[process.argv[2]]()
  .then((ok) => console.log(ok ? "pass" : "fail"))
  .catch(() => console.log("fail"));
