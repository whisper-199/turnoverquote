# TurnoverQuote

Static move-out cleaning estimate calculator. It computes break-even and target-margin prices and formats a customer quote. The tool runs in the browser and does not require a database or API key.

[Open the live pilot](https://turnoverquote-praise.manzi-sharif-7861.chatgpt.site/).

## Run locally

```sh
python3 -m http.server 8000 --directory dist
node --test model.test.mjs
```

Open `http://localhost:8000/`. The tests are separate from the local server command. Use fictional customer information when trying the pilot. This backup is not linked to automatic deployment.
