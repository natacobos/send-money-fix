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
      // Return a new state and a new array: React-Redux only re-renders when the reference changes.
      return { ...state, items: [action.payment, ...state.items] };
    default:
      return state;
  }
}

// 2. Total balance of all the user's accounts, in cents.
// fetchBalance(accountId) asks the accounts service and returns a Promise with that account's balance in cents.
// Waits for every account and logs each result. If any account fails it throws, rather than return a partial total.
// The logs leave out the balances: they are private financial data.
// They go to stderr (console.warn / console.error), so they never mix with a program's output on stdout.
async function totalBalance(accountIds, fetchBalance) {
  const results = await Promise.allSettled(accountIds.map(async (id) => fetchBalance(id)));

  let total = 0;
  const errors = [];
  results.forEach((result, i) => {
    if (result.status === "fulfilled") {
      console.warn(`[totalBalance] account ${accountIds[i]}: ok`);
      total += result.value;
    } else {
      console.error(`[totalBalance] account ${accountIds[i]}: failed:`, result.reason);
      errors.push(result.reason);
    }
  });

  if (errors.length > 0) {
    throw new AggregateError(errors, `Could not load ${errors.length} of ${accountIds.length} account balances`);
  }
  return total;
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

module.exports = { paymentsReducer, totalBalance, asyncHandler, formatCents };
