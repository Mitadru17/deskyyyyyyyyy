# Browser QA

The game itself has no dependencies. To run the optional Chromium suite:

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node qa/browser.mjs
```

Use `GAME_URL=https://your-deployment.example node qa/browser.mjs` to test a live deployment. Output goes to your platform's temporary directory by default; set `QA_OUT` to change it. The suite opens the title, plays with real keyboard/touch input, rotates portrait-locked mobile view, verifies reduced motion, clears all three levels, and confirms restart.
