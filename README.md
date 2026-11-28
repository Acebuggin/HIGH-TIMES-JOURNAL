# HIGH TIMES TRADINGS JOURNAL

A local-first futures trading journal and performance terminal for Windows and macOS.

HIGH TIMES TRADINGS JOURNAL (HTT) runs entirely on your machine: the journal database, chart screenshots,
imports and backups never leave the device. No HTT login, subscription or cloud service is required.

## What is included

- **Command Center** — account-scoped P&L, win rate, profit factor, drawdown, equity curve, session
  pulse, daily P&L, R distribution, instrument performance and recent activity.
- **Trading Calendar** — an eight-column month grid grouped by trading day in your display
  timezone: larger day cells, daily P&L, trade counts, screenshots, review indicators, weekly
  totals, month summary and review coverage.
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
- **Settings** — identity, timezone, currency, date format, week start, session start/end,
  instrument specifications, local data tools, manual installer updates, a danger zone and an
  in-app uninstall action.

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
npm run test:uninstall  # Windows installed-app uninstall regression test
```

The browser preview is a fully functional demo backed by `localStorage`. The desktop application
uses SQLite through `sql.js` with Drizzle ORM and stores everything under Electron's `userData`
folder.

## Build installers

```bash
npm run dist:win   # Windows NSIS installers (x64 + ARM64)
npm run dist:mac   # macOS DMG (x64 + arm64; must be built on macOS)
```

Outputs are written to `release/`. Windows builds produce assisted NSIS installers with a
desktop shortcut, Start Menu entry and user-selectable install directory. The current Windows
installer set supports x64 and ARM64, including a combined installer; downloadable copies and
checksums are kept in `installers/`. They are unsigned, so Windows SmartScreen may ask for
confirmation on first run. macOS Intel and Apple Silicon DMGs must be built on macOS; see
`installers/README.md` for the platform matrix and `.github/workflows/macos-installers.yml`
for the manual GitHub Actions build.

Current Windows downloads:

- `HIGH-TIMES-TRADINGS-JOURNAL-Setup-1.0.1.exe` — combined x64/ARM64
- `HIGH-TIMES-TRADINGS-JOURNAL-Setup-1.0.1-x64.exe` — x64
- `HIGH-TIMES-TRADINGS-JOURNAL-Setup-1.0.1-arm64.exe` — ARM64

## Local data and safety

- Journal database: `%APPDATA%/HIGH TIMES TRADINGS/journal.db` on Windows,
  `~/Library/Application Support/HIGH TIMES TRADINGS/journal.db` on macOS. The internal folder
  name is intentionally retained so journals survive the public brand rename; the app displays
  **HIGH TIMES TRADINGS JOURNAL**.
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
- Actual x64 NSIS installer — silent install to a fresh directory exited 0; the installed app
  launched against a fresh journal profile and reported 1 account, 12 instruments and 0 trades;
  the uninstaller was present. See `installers/README.md` for the full result.
- Automated installed-app uninstall — `npm run test:uninstall` installs the shipped x64
  installer into a disposable directory, launches the real app with an isolated smoke profile,
  clicks Settings → Uninstall app and confirms the dialog, then verifies process exit, install
  directory removal, shortcut/helper cleanup, and preservation of the 106,496-byte journal. The
  test passed against the shipped artifact and twice against the same hardened build before
  copying.

  The original manual Settings-panel test also verified the button and dialog against an
  installed build; the real `%APPDATA%\HIGH TIMES TRADINGS\journal.db` (106,496 bytes) remained
  intact with attachments and backups.
- The redesigned calendar rendered at 1500×940 in the local Chromium preview with no
  post-reload console errors.

Not verified on this host:

- macOS build, signing, notarization and installed-app testing (requires macOS; the Actions
  workflow builds unsigned DMGs but must be run on GitHub before it can be verified).
- In-place upgrade behavior. The uninstall flow and fresh launch are verified; in-place
  upgrade is still untested.
- Running the macOS Actions workflow (it is included locally but has not been pushed or run).
- SmartScreen/code-signing (the installer is unsigned).
- Native image paste/drag from the OS clipboard.
- Individual certification of every broker's CSV export; the importer supports generic
trade/execution headers and reports unmapped or invalid rows instead of guessing.
