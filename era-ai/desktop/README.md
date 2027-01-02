# Era AI desktop app

Era AI as a normal app on Mac and Windows: its own icon and window, the full Era (every engine feature on), and a
private database on the computer. Nothing talks to live Era or its database, and no account is needed anywhere.

## Install

- **Windows**: run `Era-AI-<version>-win-x64-setup.exe`. It installs for your Windows user only (no administrator
  needed) and adds Era AI to the Start menu and the desktop. The installer isn't code-signed yet, so Windows
  SmartScreen may say "Windows protected your PC": click **More info**, then **Run anyway**.
- **Mac (Apple silicon)**: open `Era-AI-<version>-mac-arm64.dmg` and drag Era AI to Applications. It isn't notarized
  yet, so the first time, right-click Era AI in Applications and choose **Open**, then **Open** again.

The first start sets up the database and takes about a minute. Later starts take a few seconds.

## Using it

- Sign up inside the app. This copy doesn't send emails: the sign-up code pops up as a notification and is already
  copied, so just paste it. The codes are also in **Era > Sign-up codes, accounts and credits**.
- New accounts have 0 credits and no plan. In the same window, pick the account and press **Add credits** or
  **Unlock the Studio plan** (every feature for 35 days).
- Claude is simulated (placeholder answers). For real answers, open **Era > Settings file**, add your
  `ANTHROPIC_API_KEY=` and `MOCK_CLAUDE=false`, then **Era > Restart Era**. The same file takes the Epoch settings.
- Your data (accounts, projects, uploads, logs) is in **Era > Open Era's data folder**:
  `%APPDATA%\Era AI` on Windows, `~/Library/Application Support/Era AI` on Mac. Uninstalling or updating keeps it.
- It uses ports 3300 (app), 3310 and 3311 (database) on 127.0.0.1 only, so it runs alongside a `localhost:3100` setup.

## Building

From `era-ai/desktop`, after `npm ci` in `era-ai` and in `era-ai/desktop`:

```
npm run build:win     # Windows installer, from Windows, Mac or Linux   -> release/Era-AI-<v>-win-x64-setup.exe
npm run build:mac     # Mac disk image, on a Mac                         -> release/Era-AI-<v>-mac-arm64.dmg
npm run build:linux   # Linux AppImage
```

`scripts/build.mjs` runs `next build` with `ERA_TARGET=desktop` (standalone server, no sharp), copies Era's Convex
functions with only the packages they import, adds a Node.js runtime and the Convex backend for the target platform,
and packages it with electron-builder (`build/installer.nsi` makes the Windows installer). `.env` files on the build
machine are never packed. Each installed copy makes its own keys on first start (`state.json` in the data folder).

`app/main.cjs` is the whole runtime: it starts the backend, pushes the functions when the app version changed, starts
Era's server, follows the functions' log for sign-up codes, and stops everything when the app quits.
