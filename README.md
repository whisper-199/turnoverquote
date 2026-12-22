# TurnoverQuote

Static move-out cleaning estimate calculator. It computes break-even and target-margin prices and formats a customer quote. The tool runs in the browser and does not require a database or API key.

[Open the live pilot](https://turnoverquote-praise.manzi-sharif-7861.chatgpt.site/).

## Run locally

```sh
python3 -m http.server 8000 --directory dist
node --test model.test.mjs app.test.mjs
```

Open `http://localhost:8000/`. The tests are separate from the local server command. Use fictional customer information when trying the pilot. This backup is not linked to automatic deployment.

## Required inputs

Enter worker-hours, the labor rate, supplies, travel, other job costs, both payment fees, the target margin, and the base price. Enter an explicit `0` for a known zero value; leaving a required field blank does not mean zero. A selected extra also needs an explicit price. Tax is optional in the form: blank means no tax, and the form passes numeric `0` to the model.

Incomplete or invalid entries clear the calculation and customer preview and disable Copy and Print. Clearing a field after a valid estimate also clears any old copy fallback. Explicit zero labor is supported, with a warning when worker-hours are positive because the results then exclude the value of that time.

Direct callers of `calc()` must supply all ten numeric fields: `hours`, `labor`, `supplies`, `travel`, `overhead`, `fee`, `fixed`, `target`, `quote`, and `tax`. Missing fields, strings, null values, and nonfinite numbers are rejected before calculation.

## Tests

Use Node.js 20 or later; no package installation is needed. The model tests cover the calculation contract and preserve the example, fee and tax behavior. The app tests execute the actual application module with a small DOM/event harness to cover required entries, stale results, selected extras, and export controls. For browser changes, also check native number-input validation in a real browser.
