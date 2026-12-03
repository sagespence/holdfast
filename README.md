# Holdfast

![tests](https://github.com/sagespence/holdfast/actions/workflows/test.yml/badge.svg)

A live operations dashboard on simulated data, built with React and TypeScript (Vite).

**Live demo: [sagespence.github.io/holdfast](https://sagespence.github.io/holdfast/)** (runs in the browser, no sign-in)

**Simulated data, not advice.** Holdfast, the operator and the account are invented. Prices come from a seeded generator running in your browser, so every visit replays the same session. There is no server, no API key, no login and no real order or account anywhere.

## What it does

Two screens, both fully interactive:

**Live operations**

![Live operations screen](docs/screenshots/live-operations.png)

- Four open positions update on a simulated feed. Each price moves in whole ticks, and a cell flashes green or red for a moment when it changes.
- Profit and loss, result in R, and dollars still at risk are recomputed on every move, per position and in total.
- A "stop new entries" switch in the side rail holds the engine. Open positions and their stops are left alone, and the next entry signal on the tape is blocked instead of logged.
- The event tape can be filtered by event kind and by rule.
- The positions table sorts by any column.
- A position sizer works out whole contracts from account size, risk per trade, entry and stop. It always rounds down and explains a zero size.
- The feed can be paused and resumed. Visitors whose system asks for reduced motion get it paused from the start.

**Replay**

![Replay screen](docs/screenshots/replay.png)

- Re-runs a recorded set of 96 invented trades by market, year and profit-target cap.
- Shows win rate, average result per trade, total, worst drawdown and longest stretch below a previous high.
- Draws the running total with every drawdown shaded, and lists the trades behind it.

## How it is built

- The whole live session is one pure reducer (`src/lib/sim.ts`). A tick is one simulated second, and the random generator's state lives inside the reducer state, so the same seed always gives the same session and every behaviour can be tested without timers.
- Position maths (`src/lib/risk.ts`) and the replay statistics (`src/lib/backtest.ts`) are plain functions with no React in them.
- Routing is a URL hash (`#/` and `#/replay`) and `base: './'` keeps every asset path relative, so the build runs from any folder or sub-path.
- No UI library and no web fonts: system font stack, one stylesheet.

## Run it

Needs Node 22 or later.

```bash
npm install
npm run dev        # local dev server
npm test           # unit and component tests (Vitest + Testing Library)
npm run typecheck
npm run build      # static site in dist/
```

## Tests

64 tests across the maths, the reducer and the rendered screens. The replay tests check that the port reproduces the figures the original static prototype printed for the same 96 trades (total +34.8R, worst drawdown -16.7R, 57 losses, 2 gap-through losses). A content test fails the build if the source ever names a cryptocurrency, and it carries a planted case that proves it can fail.

## License

MIT
