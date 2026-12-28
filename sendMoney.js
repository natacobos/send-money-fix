// The logic behind the "Send money" page of a payments web app, without React or Express installed:
// 1. the Redux reducer that holds the list of payments shown on the page,
// 2. the total balance shown at the top of the page,
// 3. the helper our Express routes use for async route handlers.

// 1. Redux reducer for the payments list. The newest payment is shown first.
const initialState = { items: [], status: "idle" };

function paymentsReducer(state = initialState, action) {
  switch (action.type) {
    case "payments/loaded":
      return { ...state, items: action.payments, status: "ready" };
    case "payments/added":
      // The same payment can arrive twice (for example after a retry): show it once.
      if (action.payment.id !== undefined && state.items.some((p) => p.id === action.payment.id)) return state;
      // Return a new state and a new array: React-Redux only re-renders when the reference changes.
      return { ...state, items: [action.payment, ...state.items] };
    default:
      return state;
  }
}

// 2. Total balance of all the user's accounts, in cents.
// fetchBalance(accountId) asks the accounts service and returns a Promise with that account's balance in cents.
// Waits for every account and logs each result. If any account fails, takes longer than timeoutMs or sends something
// that is not a whole number of cents, it throws, rather than return a wrong total.
// The logs leave out the balances and the full error objects: they can hold private data.
async function totalBalance(accountIds, fetchBalance, { logger = stderrLogger, timeoutMs = 5000 } = {}) {
  const results = await Promise.allSettled(accountIds.map(async (id) => {
    const cents = await withTimeout(fetchBalance(id), timeoutMs, "Balance request");
    if (!Number.isSafeInteger(cents)) throw new TypeError("Balance is not a whole number of cents");
    return cents;
  }));

  let total = 0;
  const errors = [];
  results.forEach((result, i) => {
    if (result.status === "fulfilled") {
      logger.info(`[totalBalance] account ${accountIds[i]}: ok`);
      total += result.value;
    } else {
      logger.error(`[totalBalance] account ${accountIds[i]}: failed: ${result.reason?.message ?? "unknown error"}`);
      errors.push(result.reason);
    }
  });

  if (errors.length > 0) {
    throw new AggregateError(errors, `Could not load ${errors.length} of ${accountIds.length} account balances`);
  }
  return total;
}

// Default logger. Both levels go to stderr, so they never mix with a program's output on stdout.
const stderrLogger = {
  info: (message) => console.warn(message),
  error: (message) => console.error(message),
};

// Rejects if the promise takes longer than ms. It stops waiting, but does not cancel the work: after a timeout,
// a transfer may still have gone through, so don't retry it without an idempotency key.
// In a route: const result = await withTimeout(paymentService(req.body), 5000, "Payment service");
function withTimeout(promise, ms, label = "Operation") {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// 3. Wraps an async Express route handler, so any error in it reaches the error-handling middleware (next(err)),
// which answers 500 "Something went wrong". Used as: app.post("/transfers", asyncHandler(async (req, res) => ...))
function asyncHandler(handler) {
  if (typeof handler !== "function") {
    throw new TypeError(`asyncHandler needs a function, got ${typeof handler}`);
  }
  return async (req, res, next) => {
    try {
      // Without await, only synchronous errors would reach the catch.
      await handler(req, res, next);
    } catch (err) {
      next(toError(err));
    }
  };
}

// Express doesn't treat every value passed to next() as an error: next(undefined) goes on to the next handler, and
// next("route") / next("router") skip routes. So a thrown value that isn't an object is wrapped in an Error.
function toError(thrown) {
  if (typeof thrown === "object" && thrown !== null) return thrown;
  return new Error(`Route handler failed with a non-error value: ${String(thrown)}`, { cause: thrown });
}

function formatCents(cents) {
  return "$" + (cents / 100).toFixed(2);
}

module.exports = { paymentsReducer, totalBalance, asyncHandler, withTimeout, formatCents };
