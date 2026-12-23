# Repository Guidelines

Vortex (Nexus Mods mod manager) game extension for **Guns of Eschaton** (UE5, Steam app
`3734220`). Flat, modular, **ESM-only** source; `npm run build` minifies the whole
import graph into one distributable `dist/index.js`.
Registers the game, two mod types (UE4SS, DLL proxy) and three installers (UE4SS, DLL,
pak) with Vortex.

## Architecture & Data Flow

**Loading.** Vortex probes `index.cjs` / `index.js` in the plugin folder and `require()`s
it (Vortex >= 2.12 = Electron 45 = Node >= 22.12, so `require(esm)` is unflagged).
`index.js` default-exports `main(context)`, which calls `registerGame` /
`registerModType` / `registerInstaller` on the context.

**Module graph** (all modules at repo root):

- Pure (Vortex-free, unit-testable): `game.js` (all constants — single source),
  `utils.js` (`toPosix`, `findWrapperDir`), `paks.js`, `ue4ss.js`, `dll.js`.
- Coupled: `vortex-api.js` (the only CJS bridge) -> `discovery.js` (`findGame`,
  `prepareForModding`) -> `index.js` (wiring).

**The Vortex API bridge.** `vortex-api.js` does
`createRequire(import.meta.url).require('vortex-api')` and re-exports
`{ fs, util, selectors }`. Vortex injects its API by patching `Module.prototype.require`
in-process; an ESM `import` cannot observe that, and npm `@nexusmods/vortex-api` is
types-only (no runtime). Rule: never `import 'vortex-api'` elsewhere; add new API facets
to this one destructure.

**Installer contract.** `test(files, gameId)` resolves
`{ supported, requiredFiles: [] }` (requiredFiles always empty); `install(files)`
resolves `{ instructions }`. Instructions are `{ type: 'copy', source, destination }`
and `{ type: 'setmodtype', value }` (UE4SS/DLL append `setmodtype` last; pak emits
copy-only). Installer priorities: ue4ss 22, dll 23, pak 25 — **smaller number wins**
(Vortex sorts installers ascending; the first supported installer handles the mod), so
UE4SS beats DLL beats pak on contested archives. Stay in the 20-100 band: per the Vortex
API docs, priority < 20 disables fomod installers and > 100 is effectively never
considered.

**Path invariants.**

- Vortex hands installers OS-native paths (backslashes on Windows): run everything
  through `toPosix` before any `path.posix` / prefix math.
- `findWrapperDir` strips one common top-level archive dir — except `ue4ss` / `mods`,
  which are legitimate UE4SS layout roots.
- UE4SS install remaps bare `Mods/` -> `ue4ss/Mods/` (UE4SS v4 layout).
- Deployment targets: paks -> `DG/Content/Paks/~mods`; UE4SS/DLL -> `DG/Binaries/Win64`
  (next to the shipping exe).

**Gotchas.**

- JSDoc/implementation mismatch: `isUE4SSInstruction` / `isDLLInstruction` are
  documented as "only touch" / "every instruction" but implemented with `.some()`
  (any-match). The any-match behavior is what ships; establish the intended Vortex
  checker semantics before changing either side.
- The bundle is whatever `index.js`'s import graph reaches: a new runtime module must
  be imported somewhere in that graph (esbuild pulls it in automatically; no zip list).
- `info.json` `version` mirrors `package.json` `version` — manual, unenforced.

## Key Directories

Flat repo — runtime modules live at root. Only three committed subdirectories:

- `test/` — behavior harness (never deployed)
- `.github/workflows/` — release workflow (never deployed)
- `.omp/` — agent tooling config (local, gitignored, never deployed)
- `dist/` — build output from `npm run build` (generated, gitignored, never committed)

## Development Commands

```sh
npm install          # dev tooling only (zero runtime dependencies)
npm run build        # esbuild -> dist/index.js, the distributable single file
npm run lint         # eslint . --max-warnings 0 — the only automated gate
node test/harness.js # full behavior suite (needs the real game; see Testing & QA)
```

Releases: push a `v*` tag; GitHub Actions runs `npm ci`, the lint gate, `npm run build`,
zips the 4 distribution files and publishes the release.

```sh
git tag v0.1.0
git push origin v0.1.0
```

## Code Conventions & Common Patterns

- **ESM only** (`"type": "module"`); `node:`-protocol imports; 4-space indent, single
  quotes, semicolons, 1tbs braces.
- Blank line required before `return` and between most statements
  (`@stylistic/padding-line-between-statements`).
- `import/order`: builtin -> external -> internal, alphabetical within groups.
  `import/exports-last`: plain `const`s must precede the first `export` statement.
- **JSDoc on every function** (warn-severity rules are fatal under `--max-warnings 0`);
  hyphen before param descriptions; lowercase `object` in type expressions.
- **JSDoc callback types:** bare `function` is rejected (`jsdoc/check-types`) and
  `Function` is rejected (`jsdoc/reject-function-type`) — write fully typed signatures:
  `function(string): boolean`, `function(Array.<object>): Promise.<boolean>`
  (pattern: the `VortexContext` typedef in `index.js`).
- Contracts have named typedefs: `VortexContext` (index.js), `GameDiscovery`
  (discovery.js), `InstallerTestResult` / `InstallerInstruction` / `InstallResult`
  (per installer module — deliberately duplicated; pak's instruction type is
  copy-only/required, ue4ss/dll's are union/optional).
- Async style: `async`/`await` for promise chains; installers return
  `Promise.resolve({ ... })` directly (no `.then` chains — that pattern triggers TS
  "convert to async function" hints).
- No try/catch in runtime modules — Vortex handles installer errors; keep it that way.
- `console`: only `debug` / `info` / `warn` / `error` allowed (no `log`).
- Unicorn bans `forEach` / `reduce` / classic `for` loops — use map / filter / some /
  for-of.
- devDependencies sit exactly at the shared config packages' peer minimums
  (`@notmike101/eslint-config-js`, `-jsdoc`) — bump them together.

## Important Files

- `index.js` — entry; `main(context)` wiring; its `VortexContext` typedef documents the
  exact context shape used.
- `game.js` — every game constant (`GAME_ID`, `STEAMAPP_ID`, paths, exe names). Change
  game identity here only.
- `vortex-api.js` — the CJS bridge (rationale in README, "Why the CJS bridge?").
- `.github/workflows/release.yml` — its zip step **is** the deployment manifest (4
  entries: bundled `index.js` from `dist/`, `package.json`, `info.json`, `gameart.png`).
- `info.json` — Vortex metadata manifest (name / author / version / description).
- `test/harness.js` — behavior suite and the stubbing-mechanics reference.
- `eslint.config.mjs` — spreads the two shared configs plus a global `dist/` ignore.

## Runtime/Tooling Preferences

- **Target runtime:** Vortex >= 2.12 (Electron 45, Node >= 22.12). Older Vortex lacks
  unflagged `require(esm)` and fails to load the ESM entry. The floor is documented,
  not enforced in code.
- **Deployment:** unzip the 4 release files into
  `%APPDATA%\Vortex\plugins\Guns of Eschaton Vortex Extension\` and restart Vortex.
  `package.json` must sit next to `index.js`, or Vortex parses the entry as
  CommonJS (`SyntaxError`).
- **Dev runtime:** Node >= 22 (CI uses 22); npm with the committed lockfile (CI runs
  `npm ci`).
- **Build:** `npm run build` (esbuild, devDependency) bundles + minifies everything
  into `dist/index.js` (single ESM file, `vortex-api` kept external, target node22);
  zero runtime dependencies; the harness keeps testing source modules.
- Git: feature branches with PRs into `main`; releases are cut by `v*` tags only.
- Commit verified changes immediately after their gates pass — never leave a
  working tree holding uncommitted work. Agent commits go through the session's
  selective-commit namespace so only agent-authored lines are staged.
- Keep `.github/workflows/*` edits in a commit of their own, separate from code
  changes: GitHub App identities are rejected pushing workflow files without the
  `workflows` permission, and a mixed commit stalls the whole push.
- Keep the checkout synced: `git fetch origin --prune --tags` and compare local `main`
  with `origin/main` at session start and before branching — working off a stale
  local `main` has caused an 11-commit drift before. Never move the shared checkout's
  HEAD yourself: branch off `origin/main` in a worktree, or ask the user to
  fast-forward the shared checkout.
- When a merged branch is deleted (local or remote), also remove its worktree
  (`git worktree remove <path>`, then `git worktree prune`); never leave orphaned
  worktrees or branches behind.
- Pull requests follow `.github/pull_request_template.md` exactly: keep every
  section heading and checkbox, fill each section in, and do not delete, rename
  or reorder them. A PR that skips or trims the template is not reviewable and
  gets sent back.

## Testing & QA

- No framework: `node test/harness.js` — bare `node:assert` inside an async `run()`;
  success prints `ALL TESTS PASSED`, failure prints the error and exits 1.
- Stubs the Vortex API by patching `Module.prototype.require` **before**
  `await import('../index.js')` — order matters: `index.js` imports `vortex-api.js`,
  which fires `require('vortex-api')` at module-eval time. (`Module._load` patching
  does not work for ESM.)
- **Cannot run in CI or on machines without the game:** `GAME_ROOT` is hardcoded
  (`C:/Games/steam/steamapps/common/GunsOfEschaton`) and the `gameart.png` dimension
  check shells out to Windows PowerShell. CI runs lint only.
- `gameart.png` must stay exactly 640x360 and at most 1 MB (asserted; Nexus packaging requirement).
- Adding tests: append a numbered-comment section inside `run()`. Registrations are
  captured automatically into `registered.{games,installers,modTypes}`; locate entries
  by name (`registered.installers.find((i) => i.name === 'gunsofeschaton-pak')`) or by
  position.