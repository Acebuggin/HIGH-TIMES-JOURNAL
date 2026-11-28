# Overnight Progress - Queue 01/09

| Field | Value |
| --- | --- |
| Date | 2026-11-26 |
| Queue | 01 - Repository integration & complete baseline |
| Operator | Buffy (single integration agent) |
| Actual concurrency | 1 agent; no subagents were available or used in this session |
| Starting commit | None - the folder was not a Git repository (`git rev-parse` exited 128) |
| Baseline commit | `0ded7f0c457117dc4089deeac204cc5f325f1902` (local `main`, 75 files) |
| Handoff history | Baseline `0ded7f0c457117dc4089deeac204cc5f325f1902`, then `f2c79ff9100b60641815169826c01369ed268fae` records it (docs-only); inspect with `git log --oneline` |
| Remote | `origin` = `https://github.com/Acebuggin/HIGH-TIMES-JOURNAL.git` |
| Remote state | Public and empty (`git ls-remote --heads` exited 0 with no refs) |
| Push | Not performed - owner explicitly withheld authorization |
| Publication / visibility | Unchanged; no release published |

## Scope completed

1. Initialized a local Git repository on `main` in the existing project folder without regenerating or moving any source.
2. Replaced the minimal ignore file with a comprehensive `.gitignore` covering dependencies, renderer/Electron output, installers, journal databases, attachments, exports, private reference material, QA captures, environment files and signing material.
3. Added `docs/REQUIREMENTS.md`: a requirement-by-requirement matrix keyed to master sections 1-9, the GitHub directive and all nine overnight queues, with PASS / FAIL / BLOCKED / NOT TESTED statuses, file references, evidence and the blocker register.
4. Added this handoff file with the baseline commands, results, decisions, blockers and next tasks.
5. Preserved local-only copies of the owner-supplied master prompt and nine-queue brief in `.reference/` (ignored by Git; not committed).
6. Added the official remote as `origin` and inspected it read-only. No fetch, merge or push was needed because it has no refs.

## Baseline evidence

Commands were run from the project root on 2026-11-26.

| Command | Result |
| --- | --- |
| `npm run typecheck` (`tsc --noEmit`) | PASS - exit 0, no diagnostics |
| `npm test` (`vitest run`) | PASS - 1 test file, 17/17 tests, 0 failed, 0 skipped, 2.44 s |
| `node -v` / `npm -v` | v26.8.1 / 11.19.0 |
| `git --version` | 2.56.0.windows.2 |
| `git ls-remote --heads https://github.com/Acebuggin/HIGH-TIMES-JOURNAL.git` | PASS - exit 0, no heads returned (remote empty) |

Previous packaging evidence carried into the tracker, not rerun in this queue:

- `installers/HIGH-TIMES-TRADINGS-JOURNAL-Setup-1.0.1-x64.exe` - 102,811,719 bytes; SHA-256 `b82708eab837689ec36b9abc34e4c8c28a529a7667ff2717c64441fe056d6f77`.
- Extracted payload EXE and installer metadata report `HIGH TIMES TRADINGS JOURNAL`, version `1.0.1`.
- Both Windows installers in `installers/` carry the current app.asar; packed renderer assets match `dist/`.
- Packaged smoke test exited 0 with `[SMOKE_OK]`.

## Changes

| Path | Change |
| --- | --- |
| `.gitignore` | Rewritten with documented categories and fixture exception |
| `docs/REQUIREMENTS.md` | New requirement matrix and blocker register |
| `docs/OVERNIGHT_PROGRESS.md` | New queue handoff record |
| `.reference/MASTER-REQUIREMENTS.txt` | Local copy only, ignored |
| `.reference/NINE-OVERNIGHT-QUEUES.txt` | Local copy only, ignored |
| `.git/` | New local repository, `main` branch, `origin` remote |

No application source, dependency, build configuration, installer or data file was modified by this queue.

## Tests and failures

- Typecheck: PASS.
- Unit tests: PASS (17/17).
- Skipped tests: none.
- Failed tests: none.
- Not run in this queue: production rebuild, installer rebuild, Playwright/Electron UI tests, install/upgrade/restore rehearsals. These remain in queues 02-09.

## Decisions

- **Local commit only.** The official remote is public and the owner explicitly asked not to push or change visibility without approval. `origin` is configured for a later authorized push.
- **Private briefs are untracked.** The supplied master prompt, nine-queue brief and reference images remain local under `.cloud-attachments/` and `.reference/`; they are excluded by `.gitignore`.
- **No binary artifacts in Git.** `release/`, installers, blockmaps, screenshots and databases stay out of the baseline commit.
- **Rail-only navigation recorded as an owner override.** Master requirement 2.5 asks for a collapsible secondary sidebar; the owner explicitly requested the 64 px rail only. Requirement 2.4 passes, 2.5 is marked FAIL (owner override), and Playbook was moved into the rail so no destination was lost.

## Blockers

1. macOS DMG builds, signing and notarization require macOS hardware and Apple credentials.
2. Windows code signing requires a certificate; 1.0.1 remains unsigned.
3. Real broker CSV exports are unavailable, so broker-specific format claims remain unverified.
4. Public push requires explicit owner authorization; remote visibility must not be changed.
5. The 1.0.0 -> 1.0.1 upgrade path is untested and needs a disposable profile.

## Next tasks

- Queue 02: visual and keyboard verification of all ten destinations at 1440x900, 1920x1080 and 1920x1200; fix clipping and document the rail-only shell.
- Queue 03: synthetic CSV fixtures, import undo coverage, broker-format labelling and larger-dataset accuracy checks.
- Queue 04: recorded import -> manual trade -> screenshots -> calendar -> restart scenario.
- Queue 05: independent reconciliation of dashboard and Performance Lab totals with multiple accounts.
- Queue 06: 10,000-trade profiling, malformed-input tests and measured performance changes.
- Queue 07: macOS DMGs remain unbuilt and the macOS Actions workflow has not been pushed or run; Windows ARM64, checksums, actual install test and compatibility documentation are complete.
- Queue 08: versioned migrations, pre-migration backup, downgrade guard and real upgrade rehearsal.
- Queue 09: full acceptance run and delivery report before requesting publication approval.

## Packaging simplification - branding/installer review

The 1.0.1 Windows package was rebuilt after removing runtime `node_modules` from the payload:

- `sql.js` is bundled into `dist-electron/main.cjs`; only `sql-wasm.wasm` ships as an extra resource.
- `app.asar` is 2,008,471 bytes with the renderer, Electron bundles and `package.json`; it contains no `node_modules` and no browser demo chunk. SHA-256 `08d05623239b6a0c6cdab2ba61328071802e0f13ab2062293e28ff7a47c1f5d1`.
- Each installer's unpacked payload is 2.7 MB of resources (2.0 MB asar, 673 KB WASM, `elevate.exe`); there is no `app.asar.unpacked` directory and no duplicate window icon.
- Windows installers: combined x64/ARM64 `HIGH-TIMES-TRADINGS-JOURNAL-Setup-1.0.1.exe` 200,741,075 bytes; x64 `...-x64.exe` 102,811,719 bytes; ARM64 `...-arm64.exe` 98,525,800 bytes. Downloadable copies and SHA-256 checksums are in `installers/`.
- Both Windows payloads carry the same `app.asar`, byte-identical to the current `dist/` and `dist-electron/`; the packaged renderer contains the single-rail `w-[72px]` marker. The packaged x64 smoke test passed; ARM64 is payload-checked only on this x64 host.
- NSIS shortcut and uninstall labels use the top-level `productName` through `${productName}`; the EXE metadata uses the same top-level fields.
- EXE metadata: ProductName and CompanyName `HIGH TIMES TRADINGS JOURNAL`; FileVersion `1.0.1`; ProductVersion `1.0.1.0`; LegalCopyright `Copyright © 2026 HIGH TIMES TRADINGS JOURNAL`.
- Actual x64 NSIS installer test on a fresh install directory and fresh journal profile: install exit 0; installed app launched; `[SMOKE_OK] {"accounts":1,"instruments":12,"trades":0,"netPnl":18.75,"points":4,"accountsAfter":true,"accountRoundTrip":true}`; uninstaller present. The in-app uninstall flow is verified separately below; in-place upgrade remains untested.
- Packaged smoke test: exit 0, `[SMOKE_OK] {"accounts":1,"instruments":12,"trades":0,"netPnl":18.75,"points":4,"accountsAfter":true,"accountRoundTrip":true}`.
- The earlier 125,910,219-byte installer and its `f7de93c3...` hash are superseded by this rebuild.

## In-app uninstall verification (2026-11-26)

The Settings uninstall flow was exercised on a fresh x64 NSIS install of a current-source test build:

- The installed **Uninstall app** button and confirmation dialog opened.
- The helper waited for the app, force-stopped it, and only then started the NSIS uninstaller.
- The install directory was removed, desktop and Start Menu shortcuts were removed, and the temp helper was deleted.
- `%APPDATA%\HIGH TIMES TRADINGS\journal.db` remained at 106,496 bytes; `attachments` and `backups` were still present, along with Electron cache/state files.
- The app process no longer ran after cleanup.

Implementation detail: Electron's child helper was terminated with the app on exit, so the helper is now created through WMI outside the app's process job. The helper runs NSIS silently, waits for it, then removes any files or shortcuts NSIS leaves behind.

`installers/` was rebuilt from the current source after this helper change. The shipped x64 installer passed the automated installed-button uninstall check; ARM64 remains payload-checked only on this x64 host.

## Automated uninstall regression and helper hardening (2026-11-26)

Added `scripts/test-installed-uninstall.mjs` and `npm run test:uninstall`. The test installs the shipped x64 installer into a disposable directory, launches the real app with `HTT_SMOKE_TEST`/`HTT_SMOKE_DIR` so the user's journal is untouched, clicks Settings -> Uninstall app, accepts the dialog, and verifies:

- app process exit;
- install directory, desktop shortcut, Start Menu shortcut and helper script cleanup;
- an intact 106,496-byte journal in the disposable profile;
- no demo trades.

The first run exposed a Windows file-lock timing issue: NSIS sometimes left the main executable behind when cleanup ran immediately. The helper now retries install-directory removal for up to 20 attempts and the test waits for cleanup. The test passed twice against the hardened build and once against the shipped x64 artifact.

Other helper hardening:

- The app image name is derived from `app.getPath('exe')` instead of a hardcoded taskkill name.
- WMI process creation is checked with `spawnSync`; a failed WMI create removes the helper and returns an error to the Settings UI instead of leaving a silent no-op.
- Shortcut cleanup uses Electron's actual desktop and appData paths.

Latest final Windows checksums:

- x64: `b82708eab837689ec36b9abc34e4c8c28a529a7667ff2717c64441fe056d6f77`
- ARM64: `6ef88b42799a9e11d77858deb4bf3689acf2c7d312db8bd32530da21555fae0f`
- combined: `0b8eb03471e4cdf393feed3239233a7bf3ed3351cfb88749a58b585b376f1225`

## Recovery / push procedure (only after owner approval)

```bash
git status
git log --oneline --decorate -3
git fetch origin
# If the remote is still empty:
git push -u origin main
git ls-remote origin refs/heads/main
```

If the remote has gained commits, reconcile them with a normal merge or rebase; never force-push. Verify the remote SHA equals the intended local commit before reporting the push as complete.
