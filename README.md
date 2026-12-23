# Guns of Eschaton — Vortex Game Extension

Vortex game extension for **Guns of Eschaton** (Steam app `3734220`): registers the
game, deploys mods into `DG/Content/Paks/~mods`, and installs UE4SS / DLL-proxy / pak
mods into `DG/Binaries/Win64`.

## Install

1. Download the latest release zip.
2. Unzip it into `%APPDATA%\Vortex\plugins\Guns of Eschaton Vortex Extension\` (create
   the folder if it does not exist).
3. Restart Vortex.

The folder must contain `package.json` next to `index.js`: the extension is authored in
ESM and needs `"type": "module"` for Vortex to load the entry correctly.

**Requirements:** Vortex 2.12 or newer (Electron 45, Node >= 22.12). Older Vortex
releases bundle Node without unflagged `require(esm)` and will fail to load the ESM
entry.

## Releases

Pushing a `v*` tag (e.g. `v0.1.0`) runs
[`.github/workflows/release.yml`](.github/workflows/release.yml): it installs
dependencies, runs the ESLint gate, builds the minified single-file bundle, and zips
the four distribution files (`index.js`, `package.json`, `info.json`, `gameart.png`),
publishing a GitHub release containing the zip.

```sh
git tag v0.1.0
git push origin v0.1.0
```

## Development

Requirements: Node >= 22.

```sh
npm install
npm run build         # esbuild -> dist/index.js, the distributable single file
npm run lint          # ESLint 9 gate, zero warnings allowed
node test/harness.js  # exercises every code path against the real game install
```

The harness stubs the Vortex API and hardcodes the install path
(`C:/Games/steam/steamapps/common/GunsOfEschaton`), so it only runs on a machine that
has the game installed. It is not part of CI for that reason; CI runs the lint gate.

## Layout

| File | Role |
| --- | --- |
| `index.js` | ESM entry: `export default main(context)` — registers game, mod types, installers |
| `game.js` | Constants: game id, Steam app id, folder paths |
| `discovery.js` | `findGame` + `prepareForModding` |
| `utils.js` | Path helpers shared by the installers (`toPosix`, `findWrapperDir`) |
| `vortex-api.js` | CommonJS bridge to the host API (see below) |
| `paks.js` | pak installer — deploys into `DG/Content/Paks/~mods` |
| `ue4ss.js` | UE4SS installer — deploys into `DG/Binaries/Win64` |
| `dll.js` | DLL-proxy installer — deploys into `DG/Binaries/Win64` |

Eight ESM modules; `vortex-api.js` is the single deliberate CommonJS seam.

### Why the CJS bridge?

Vortex injects its API by patching CommonJS `Module.prototype.require` inside the
Vortex process, and the npm `@nexusmods/vortex-api` package ships types only (no
runtime JavaScript). A native ESM `import 'vortex-api'` can therefore never resolve.
`vortex-api.js` uses `createRequire(import.meta.url).require('vortex-api')`, which
routes through Vortex's patched `require` and receives the injected API. Everything
else in the extension is pure ESM.