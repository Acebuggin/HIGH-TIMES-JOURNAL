# HIGH TIMES TRADINGS

A local-first futures trading journal and performance terminal for Windows and macOS.

HIGH TIMES TRADINGS (HTT) runs entirely on your machine: the journal database, chart screenshots,
imports and backups never leave the device. No HTT login, subscription or cloud service is required.

## What is included

- **Command Center** — account-scoped P&L, win rate, profit factor, drawdown, equity curve, session
  pulse, daily P&L, R distribution, instrument performance and recent activity.
- **Trading Calendar** — month grid grouped by trading day in your display timezone, daily P&L,
  trade counts, screenshots and review indicators, plus a monthly summary rail.
- **Trade Ledger** — sortable, filterable, paginated TanStack table with saved column visibility,
  multi-select actions, review marking, CSV export and keyboard-friendly controls.
- **Performance Lab** — edge broken down by instrument, weekday, hour, session, strategy, direction,
  duration, size and more, with sample-size warnings and drill-down into the underlying trades.
- **Firms & Accounts** — connect Lucid Trading, Apex Trader Funding, Futures Elite,
  MyFundedFutures or another firm/broker with an account name, account ID, size, status and rules.
  Each account keeps its own starting balance, profit target, drawdown usage and performance, and
  can log a trade directly. Connections are local records: HTT does not sign into firm portals,
  place orders or claim external API sync.
- **Playbook** — documented setups with entry/exit rules, risk rules, confluences, sessions,
  instruments, checklists and real linked performance.
- **Review Room** — daily, weekly and monthly reviews with wins, mistakes, lessons, next-session
  plans, grades, discipline and screenshots.
- **Trade Vault** — chronological screenshot archive with day, instrument and account filters,
  full-text tags and a zoom/pan lightbox.
- **Import Center** — CSV import for completed trades and executions with header mapping,
  duplicate detection, invalid-row reporting, preview totals, batch commit and undo.
- **Control Panel** — identity, timezone, currency, date format, week start, session start/end,
  instrument specifications, local data tools, manual installer updates and a danger zone.

## Futures coverage

NQ, MNQ, ES, MES, YM, MYM, RTY, M2K, GC, MGC, CL, MCL.

Each instrument carries its own tick size, tick value, point value and typical session profile.
Execution imports are matched FIFO into round-turn trades. Open positions are reported separately
and are not silently turned into completed trades. Broker-reported P&L is kept separate from the
calculated P&L, so imported statements stay auditable.

Daily grouping follows the configurable session end (default 17:00 in the display timezone).
Trades closed at or after that boundary roll into the next trading day, so an overnight winner is
attributed to the session in which it closed. Set the session end to 00:00 for calendar-day
grouping. Day Review reports closed and opened trades separately to keep overnight positions from
inflating a day's results.

## Run locally

Requires Node.js 20+ and npm.

```bash
npm install
npm run dev        # Electron + Vite on 127.0.0.1:5180
npm run dev:web    # browser preview with a local demo journal
npm test           # engine tests
npm run typecheck  # TypeScript
```

The browser preview is a fully functional demo backed by `localStorage`. The desktop application
uses SQLite through `sql.js` with Drizzle ORM and stores everything under Electron's `userData`
folder.

## Build installers

```bash
npm run dist:win   # Windows NSIS installer (x64)
npm run dist:mac   # macOS DMG (x64 + arm64; must be built on macOS)
```

Outputs are written to `release/`. Windows builds produce an assisted NSIS installer with a
desktop shortcut, Start Menu entry and user-selectable install directory. The installer for this
revision is `release/HIGH-TIMES-TRADINGS-Setup-1.0.1-x64.exe`. It is unsigned, so Windows
SmartScreen may ask for confirmation on first run.

## Local data and safety

- Journal database: `%APPDATA%/HIGH TIMES TRADINGS/journal.db` on Windows,
  `~/Library/Application Support/HIGH TIMES TRADINGS/journal.db` on macOS.
- Screenshots: original files and generated thumbnails under the same `userData` folder.
- Backups contain the SQLite database **and** every original screenshot. Restore validates the
  archive, creates a safety backup of the current journal, then replaces the data.
- Writes to the database are atomic (temporary file + rename), and the app refuses to run two
  instances against the same journal at once.
- Deleting journal data keeps accounts, instruments, strategies and settings.

## Verification status

Verified on this Windows host:

- `npm test` — 17/17 engine tests passing (calculations, drawdown, timezone and session-boundary
  grouping, FIFO and reversal matching, fee allocation, duplicate detection).
- `npx tsc --noEmit` — clean.
- `npm run build` — production renderer and Electron bundles build successfully.
- Electron smoke test against real SQLite — bootstrap, save trade, load trade, calculated net P&L,
  account association and delete all verified through the preload/IPC bridge.
- Packaged Windows build — the unpacked installer payload boots with the bundled sql.js WASM,
  seeds accounts and instruments, saves a trade through IPC, verifies the computed net P&L and
  deletes it (exit 0).
- All ten pages render without console errors in a Chromium render pass; day review and the Add
  Trade dialog were exercised.

Not verified on this host:

- macOS build, signing, notarization and installed-app testing (requires macOS).
- Running the NSIS installer itself on a clean machine, uninstall and in-place upgrade behavior,
  and SmartScreen/code-signing (the installer is unsigned).
- Native image paste/drag from the OS clipboard.
- Individual certification of every broker's CSV export; the importer supports generic
trade/execution headers and reports unmapped or invalid rows instead of guessing.
