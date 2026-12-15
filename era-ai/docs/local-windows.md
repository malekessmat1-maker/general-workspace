# Run Era AI on your own Windows PC

This sets up the full Era AI on one Windows PC, with every Rushes feature on. It runs at **http://localhost:3100**
and starts by itself every time you log in. It has its own private database on the PC, so it's separate from live Era
and from anyone else's copy. Nothing is uploaded and live Era isn't touched.

## Set it up (once, about 10 to 20 minutes)

1. Download `setup-era-windows.ps1` and save it to your Downloads folder.
2. Open **PowerShell**. A normal window is fine: Start menu, type PowerShell, press Enter.
3. Paste this and press Enter:

   ```
   powershell -ExecutionPolicy Bypass -File "$HOME\Downloads\setup-era-windows.ps1"
   ```

4. Wait. The script:
   - installs Git and Node.js if they're missing. Windows may ask you to allow the installers.
   - downloads Era's production code to `C:\Users\<you>\era-local`.
   - installs the app.
   - sets up the private database.
   - turns the features on: `ERA_ENGINES=all`, `NEXT_PUBLIC_ERA_ENGINES=editor,anim,dna`, `MOCK_CLAUDE=true`.
   - makes Era start at login.
   - opens http://localhost:3100/signup when it's ready.

   The first start compiles the app, so the first page can take a few minutes to appear.
5. If Windows Firewall asks about Node.js or `convex-local-backend`, either answer works. Era only needs this PC.

To update to the newest production code later, run the same command again. Your accounts and projects stay.

## Sign up and get the confirmation code

The local copy doesn't send emails. The 8-digit code is written to the local database's log instead.

1. On http://localhost:3100/signup, fill in the form and press **Create account**.
2. In PowerShell, run:

   ```
   ~\era-local\era codes
   ```

   It shows the latest codes, for example `48213907   you@example.com   sign-up`.
3. Type that code into the sign-up page.

Password-reset codes appear the same way.

## Add credits and unlock features

New accounts start with 0 credits and no plan, so exports and AI Video are locked. Era has to be running for these
commands, and they only change this PC's database.

```
~\era-local\era credits you@example.com 1000     # adds 1000 credits (up to 10000 at a time; run it again for more)
~\era-local\era unlock you@example.com           # the Studio plan for 35 days: every plan feature, plus its monthly credits
~\era-local\era users                            # lists the local accounts
```

## Everyday commands

| What | Command |
|---|---|
| Stop Era until the next login | `~\era-local\era stop` |
| Start it again now (hidden, keeps running) | `Start-Process wscript "$HOME\era-local\start-era.vbs"`, or log out and back in |
| See what went wrong | open `~\era-local\logs\` (`next.log` for the app, `convex.log` for the database, `era.log` for starts and restarts) |
| Remove the automatic start | in Task Scheduler, delete **Era AI (local)**. If the setup used the Startup folder instead, delete `Era AI (local).vbs` from `shell:startup`. |

If Era stops, the runner restarts it by itself.

## What's different from live Era

- **Claude is simulated** (`MOCK_CLAUDE=true`), so VIVI's plans and answers are placeholder text. For real answers, add
  your own `ANTHROPIC_API_KEY=...` line to `~\era-local\general-workspace\era-ai\.env.local`. Remove the `MOCK_CLAUDE=true`
  line there too, then run `era stop` and start it again (see Everyday commands). Never send the key to anyone or commit it.
- **No emails and no payments.** Codes come from `era codes`, and credits come from `era credits`.
- Uploads are stored on this PC in `era-ai\.data`.

## If something goes wrong

- **"Something already answers on port 3100"**: another program uses that port, or an older test forwarded
  `localhost` to another computer. The setup removes that forwarding by itself, which needs a Windows OK. If it's still
  there, run `netsh interface portproxy reset` in an **Administrator** PowerShell, then run the setup again.
- **npm ci failed**: usually the internet connection dropped. Run the setup again.
- **The page doesn't load after a restart**: give it a minute, because the app compiles on first use. Then check
  `~\era-local\logs\era.log`.

## For developers

- The setup is `era-ai/scripts/local/setup-era-windows.ps1`, built from `setup-era-windows.template.ps1` and the runner
  `era-local.mjs` by `node scripts/local/build-windows-setup.mjs`. The runner also works on macOS and Linux:
  `ERA_APP_DIR=/path/to/era-ai node scripts/local/era-local.mjs setup`.
- The checkout is the production branch `claude/vibrant-pascal-ikc1qk`, as a local branch `local/era-all`. Its push URL is
  disabled, because pushing production would deploy live Era.
- The local Convex backend runs in anonymous mode (`CONVEX_AGENT_MODE=anonymous`), so it needs no Convex account.
  `ERA_AUTH_DEV_CODES=true` makes it log codes, which it only does on a local backend. The sign-in keys
  (`JWT_PRIVATE_KEY`, `JWKS`) are generated on the PC and never leave it.
- `era credits` and `era unlock` call `rpc/claude:server_claude_admin_adjust` and `server_claude_grant_plan` with `npx convex run`
  on the local deployment only.
