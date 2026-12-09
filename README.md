# Fix the send money screen

`sendMoney.js` has three pieces of the "Send money" page of a payments web app: the Redux reducer that holds the
list of payments shown on the page, the function that adds up the total balance shown at the top, and the helper
our Express routes use for async route handlers. React and Express are not installed: it is plain JavaScript.

See it working, from this folder:

```
sh run.sh
```

You need Node.js 18 or newer (`node --version` should work in a terminal). Nothing else to install: no
`npm install`. You may use your usual AI tool; we will watch how you use it. Please think out loud.

## Your task: 8 minutes

Users report **3 problems** in production. Fix each one in `sendMoney.js`. They are independent: you can fix them
in any order.

1. **A new payment doesn't show on the page.** After the user sends money, the new payment is in the Redux store,
   but the list on the page doesn't change until they reload. The new payment must appear at the top of the list.
2. **The total balance shows $0.00.** The user has money in their accounts, but the total at the top of the page
   is always `$0.00`. It must be the sum of all their accounts.
3. **A transfer never gets an answer when the payment service is down.** The user's request keeps waiting instead
   of getting the API's error answer (500 "Something went wrong"). Any error in an async route must reach the
   error-handling middleware.

If one problem takes you more than 3 minutes, move on to the next.

At 8 minutes we stop. Then run, from this folder:

```
sh check/check.sh
```

It shows which fixes work. Do not edit the `check` folder.
