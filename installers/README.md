# HIGH TIMES TRADINGS JOURNAL installers

Version **1.0.1** · Windows builds 2026-11-26

## Windows downloads

| Architecture | Installer | Size |
| --- | --- | ---: |
| x64 + ARM64 (recommended) | [`HIGH-TIMES-TRADINGS-JOURNAL-Setup-1.0.1.exe`](./HIGH-TIMES-TRADINGS-JOURNAL-Setup-1.0.1.exe) | 200,741,075 bytes |
| x64 only | [`HIGH-TIMES-TRADINGS-JOURNAL-Setup-1.0.1-x64.exe`](./HIGH-TIMES-TRADINGS-JOURNAL-Setup-1.0.1-x64.exe) | 102,811,719 bytes |
| ARM64 only | [`HIGH-TIMES-TRADINGS-JOURNAL-Setup-1.0.1-arm64.exe`](./HIGH-TIMES-TRADINGS-JOURNAL-Setup-1.0.1-arm64.exe) | 98,525,800 bytes |

The combined installer detects the Windows architecture and installs the matching x64 or ARM64
payload. The individual installers are smaller if you already know which one you need.

Windows 10 and Windows 11 on x64 are supported. Windows 11 on ARM is supported by the ARM64
payload or the combined installer.

SHA-256:

```text
b82708eab837689ec36b9abc34e4c8c28a529a7667ff2717c64441fe056d6f77  HIGH-TIMES-TRADINGS-JOURNAL-Setup-1.0.1-x64.exe
6ef88b42799a9e11d77858deb4bf3689acf2c7d312db8bd32530da21555fae0f  HIGH-TIMES-TRADINGS-JOURNAL-Setup-1.0.1-arm64.exe
0b8eb03471e4cdf393feed3239233a7bf3ed3351cfb88749a58b585b376f1225  HIGH-TIMES-TRADINGS-JOURNAL-Setup-1.0.1.exe
```

Verify on Windows PowerShell:

```powershell
Get-FileHash .\HIGH-TIMES-TRADINGS-JOURNAL-Setup-1.0.1.exe -Algorithm SHA256
```

Or from Git Bash:

```bash
sha256sum -c SHA256SUMS.txt
```

The installers are unsigned, so SmartScreen may ask for confirmation.

## Actual installer test

The x64 NSIS installer was run on this Windows host on 2026-11-26, not just the unpacked payload:

- Silent install to a fresh temporary directory: exit `0`
- Installed executable and uninstaller were present at
  `HIGH TIMES TRADINGS JOURNAL.exe` and `Uninstall HIGH TIMES TRADINGS JOURNAL.exe`
- Fresh journal profile launch through the installed executable: exit `0`
- Installed-app smoke output:
  `[SMOKE_OK] {"accounts":1,"instruments":12,"trades":0,"netPnl":18.75,"points":4,"accountsAfter":true,"accountRoundTrip":true}`
- The installed app opened a new SQLite journal with **0 trades**; no demo data was seeded
- The NSIS uninstaller was present and could be launched

That smoke output was produced by the prior payload. The hardened final x64 installer in this folder was installed and launched through the automated uninstall test; its isolated smoke profile opened a 106,496-byte journal with no demo trades.

The in-app **Settings → Application → Uninstall** flow was verified on 2026-11-26 against the
hardened x64 installer in this folder: the button and confirmation dialog opened, the app exited,
the install directory was emptied, desktop/Start Menu shortcuts were removed, the helper was
cleaned up, and the isolated smoke journal remained intact at 106,496 bytes. The same test passed
twice before the shipped artifacts were copied. In-place upgrade is still unverified.

## Automated uninstall regression test

Run from the project root after building an installer:

```bash
npm run test:uninstall
```

Set `INSTALLER_PATH` to test a specific build; the default is the shipped x64 installer. The test
uses `HTT_SMOKE_TEST`/`HTT_SMOKE_DIR` with a disposable profile, installs silently, launches the
real installed app detached, clicks **Settings → Uninstall app**, accepts the dialog, then verifies:

- the app process exits;
- the install directory, desktop shortcut, Start Menu shortcut and helper script are gone;
- the isolated journal database remains intact;
- no demo trades were created.

It requires Windows and an existing installer; it does not touch the real journal profile.

## macOS downloads

**No macOS DMG is included in this folder yet.** The project is configured for both Intel and
Apple Silicon macOS targets, but a macOS DMG cannot be built on Windows. electron-builder
explicitly requires a macOS build host.

A manual GitHub Actions workflow is included at
[`.github/workflows/macos-installers.yml`](../.github/workflows/macos-installers.yml). It builds
both architectures on a macOS runner, generates `SHA256SUMS-macos.txt`, and uploads the DMGs as
workflow artifacts. It is not pushed or run yet; this Windows host cannot execute it.

Expected files:

- `HIGH-TIMES-TRADINGS-JOURNAL-1.0.1-x64.dmg` for Intel Macs
- `HIGH-TIMES-TRADINGS-JOURNAL-1.0.1-arm64.dmg` for Apple Silicon Macs

To build locally on a Mac:

```bash
npm ci
npm run dist:mac
```

Copy both DMGs into this folder and regenerate `SHA256SUMS.txt`. Apple signing and notarization
are still required for a normal double-click install without Gatekeeper warnings.

## No demo data

The installed desktop app does not ship or seed demo trades.

- The production renderer excludes the browser demo chunk. No `demo-*.js` asset is present in
  the packaged asar.
- Both Windows payloads share the same asar with no demo, seed, or `node_modules` entries.
- The SQLite seed contains only the default **Main Account**, the 12 instrument specifications,
  default settings, and mistake categories. It does not insert trades, strategies, screenshots,
  or demo reviews.
- The browser demo remains available only through `npm run dev:web`; it is not part of the
  installed application.

The ARM64 executable was payload-checked on this x64 host but cannot be launched here. It has
the same asar as the smoke-tested x64 build.

## Packaged payload

Each installer embeds:

- `resources\app.asar` — 2,008,471 bytes
- `resources\sql-wasm.wasm`
- the Electron runtime

The asar contains no `node_modules` and no demo asset. Its `dist/` and `dist-electron/` match the
current production build. SHA-256:
`08d05623239b6a0c6cdab2ba61328071802e0f13ab2062293e28ff7a47c1f5d1`.

## Data folder

The public name is **HIGH TIMES TRADINGS JOURNAL**, but the internal journal folder is retained
as `HIGH TIMES TRADINGS` so existing data is not orphaned:

- Windows: `%APPDATA%\HIGH TIMES TRADINGS\journal.db`
- macOS: `~/Library/Application Support/HIGH TIMES TRADINGS/journal.db`

Uninstalling removes the application; the journal folder is intentionally left in place. Delete
it separately if a complete data removal is wanted.

## Rebuilding

From the project root:

```bash
npm ci
npm run dist:win
```

The Windows configuration builds the combined installer and both individual installers. Copy the
new `.exe` files into this folder and regenerate the checksums:

```bash
cp release/HIGH-TIMES-TRADINGS-JOURNAL-Setup-1.0.1*.exe installers/
cd installers
sha256sum HIGH-TIMES-TRADINGS-JOURNAL-Setup-1.0.1*.exe > SHA256SUMS.txt
```
