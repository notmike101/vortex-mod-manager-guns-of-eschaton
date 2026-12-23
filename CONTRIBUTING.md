# Contributing

Thanks for wanting to make the **Guns of Eschaton** Vortex extension better. This guide takes you from "I could help" to a tested change without guessing our habits.

## Ways to help

Code contributions are welcome, but they are not the only door in:

- **Reproduce install reports.** Install a specific Nexus mod with specific Vortex and game versions and report exactly what happens.
- **Run the 80/20 pass.** Install the most popular mods for the game on Nexus Mods and note which fail and why.
- **Improve docs.** Clarify a confusing sentence in `README.md` or `AGENTS.md`, or report a stale command or link here.
- **Fix a bug, big or small.** Installer edge cases and mod-layout support are the usual suspects.

You do not need to know the Vortex API to start. We do not promise review turnaround times we cannot sustain.

## Where things go

- **Bugs and mod-support requests:** open a GitHub issue. Include the Vortex version, game version, a link to the mod archive, the exact steps, expected vs. actual behavior, and what the Vortex log showed. Steps you used to reproduce beat adjectives like "broken".
- **Bigger changes** (new mod types, new installers, deployment-path changes): open an issue to discuss before writing code.
- **Questions:** GitHub issues are fine; ask early.
- **Security:** never file a public issue for a vulnerability. This repo has no private reporting channel yet (no SECURITY.md, no Security-tab reporting); hold disclosure until the maintainer establishes one.

## Setup: your first reproducible step

Requirements: Node.js >= 22 (CI uses 22) and Git. The lint gate needs nothing else; the behavior suite additionally needs the game installed.

```sh
git clone https://github.com/notmike101/vortex-mod-manager-guns-of-eschaton.git vortex-game-extension
cd vortex-game-extension
npm ci          # dev tooling only; the extension itself has zero runtime dependencies
npm run build   # esbuild -> dist/index.js, the distributable single file
npm run lint    # eslint --max-warnings 0 — the gate every PR must pass
```

Optional behavior suite (needs the real game):

```sh
node test/harness.js   # prints ALL TESTS PASSED on success
```

The harness exercises registration, installers and deployment against a real install at `C:/Games/steam/steamapps/common/GunsOfEschaton` (hardcoded in `test/harness.js`), and its gameart dimension check shells out to Windows PowerShell. It cannot run without the game; CI runs lint only.

Try it in Vortex: run `npm run build`, then copy the four release files (`dist/index.js` renamed to `index.js`, plus `package.json`, `info.json`, `gameart.png`) into `%APPDATA%\Vortex\plugins\<folder>\`, keeping `package.json` next to `index.js`, then restart Vortex and check that the game is discovered and mods install. Vortex >= 2.12 is required.

## Code conventions

AI agents: read and follow [`AGENTS.md`](AGENTS.md) before making changes — it is the module map and the rule source: flat ESM modules, JSDoc on every function, import ordering, the unicorn bans, no try/catch in runtime modules, and the rule that `vortex-api.js` is the only CJS bridge. Invariants worth memorizing:

- A new runtime module is bundled automatically as long as `index.js`'s import graph reaches it — esbuild pulls imports in, so there is no zip list to update (see `AGENTS.md`, Gotchas).
- Normalize paths with `toPosix` before any `path.posix` prefix math.
- Installer priorities stay in the 20-100 band (smaller number wins).

### If you contribute with an AI agent

[`AGENTS.md`](AGENTS.md) is this repo's instruction file for AI coding agents: read and follow it before editing. It carries the module map, the conventions list and the testing mechanics (stub order, hardcoded `GAME_ROOT`); its architecture and test context are useful to human contributors too. Where this guide and `AGENTS.md` disagree on code rules, `AGENTS.md` wins.

## Pull requests

- Branch from `main`; one milestone per PR; keep the diff focused.
- Follow `.github/pull_request_template.md` exactly: keep every section heading and checkbox, fill each section in, and do not delete, rename or reorder them. PRs that skip or trim the template get sent back.
- Run `npm run lint` — and `node test/harness.js` if you have the game — before opening. The PR template checklist applies.
- A reviewer needs: what changed, how you tested it, and the gate output.
- Releases are cut by `v*` tags only; GitHub Actions builds the release zip from the tagged tree.

## References one link away

- [`AGENTS.md`](AGENTS.md) — the repo's instructions for AI coding agents: module map, conventions and testing mechanics (also useful architecture and test context for humans).
- [`README.md`](README.md) — install and usage.
- Vortex wiki: [packaging](https://github.com/Nexus-Mods/Vortex/wiki/How-to-package-a-game-extension), [testing](https://github.com/Nexus-Mods/Vortex/wiki/How-to-test-a-game-extension) and [uploading](https://github.com/Nexus-Mods/Vortex/wiki/How-to-upload-an-extension-to-nexus) game extensions.
