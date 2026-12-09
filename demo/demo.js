// Shows the three problems. Run from the repository folder: sh run.sh
const { paymentsReducer, totalBalance, asyncHandler, formatCents } = require("../sendMoney.js");

process.on("unhandledRejection", (err) => {
  console.log("   (Node.js: unhandled promise rejection: " + err.message + ")");
});

async function main() {
  console.log("1. The user sends money to Mia");
  let state = paymentsReducer(undefined, {
    type: "payments/loaded",
    payments: [{ id: 2, to: "Ana", cents: 2000 }, { id: 1, to: "Omar", cents: 1500 }],
  });
  // React-Redux re-renders the list only when the selected value is a different object (===).
  let selected = state.items;
  let onScreen = selected.map((p) => p.to);
  state = paymentsReducer(state, { type: "payments/added", payment: { id: 3, to: "Mia", cents: 500 } });
  if (state.items !== selected) {
    selected = state.items;
    onScreen = selected.map((p) => p.to);
  }
  console.log("   in the store:   " + state.items.map((p) => p.to).join(", "));
  console.log("   on the screen:  " + onScreen.join(", "));

  console.log("\n2. Total balance at the top of the page");
  const balances = { checking: 12000, savings: 8000 };
  const fetchBalance = (id) => new Promise((resolve) => setTimeout(() => resolve(balances[id]), 20));
  const total = await totalBalance(Object.keys(balances), fetchBalance);
  console.log("   accounts: checking $120.00, savings $80.00");
  console.log("   total shown: " + formatCents(total));

  console.log("\n3. POST /transfers while the payment service is down");
  const route = asyncHandler(async (req, res) => {
    const paymentService = () => Promise.reject(new Error("Payment service unavailable"));
    const result = await paymentService(req.body);
    res.status(201).json(result);
  });
  let answered = false;
  const res = {
    status(code) { this.code = code; return this; },
    json(body) { answered = true; console.log("   answer: " + this.code + " " + JSON.stringify(body)); },
  };
  const errorMiddleware = (err) => res.status(500).json({ error: "Something went wrong" });
  route({ body: { to: "Mia", cents: 500 } }, res, errorMiddleware);
  await new Promise((resolve) => setTimeout(resolve, 1000));
  if (!answered) console.log("   no answer after 1 second: the user's request is still waiting");
}

main();
