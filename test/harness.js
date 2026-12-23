/* Test harness for the Guns of Eschaton Vortex game extension.
   Stubs the 'vortex-api' module (unavailable outside Vortex) and exercises
   every code path in index.js, including discovery against the real install. */

import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { Module } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const GAME_ROOT = 'C:/Games/steam/steamapps/common/GunsOfEschaton';

const registered = { games: [], installers: [], modTypes: [] };

const stub = {
    fs: {
        /**
         * Create a directory tree, mirroring Vortex's ensureDirWritableAsync.
         *
         * @param {string} p - The directory path to create.
         *
         * @returns {Promise} Resolves once the directory exists.
         */
        ensureDirWritableAsync: (p) => fs.promises.mkdir(p, { recursive: true }),
    },
    util: {
        /**
         * Pass the instruction checker through unchanged.
         *
         * @param {function(Array.<object>): Promise.<boolean>} fn - The instruction checker to wrap.
         *
         * @returns {function(Array.<object>): Promise.<boolean>} The same checker function.
         */
        toBlue: (fn) => fn,
        GameStoreHelper: {
            /**
             * Resolve the stubbed Steam app id to the real install path.
             *
             * @param {Array.<string>} ids - The Steam application ids queried.
             *
             * @returns {Promise.<object>} Resolves to a game path record.
             */
            findByAppId: (ids) => {
                assert.deepStrictEqual(ids, ['3734220']);

                return Promise.resolve({ gamePath: GAME_ROOT, store: 'steam' });
            },
        },
    },
    selectors: {
        /**
         * Return a discovery record pointing at the real install.
         *
         * @param {object} state - The Vortex state, unused by this stub.
         * @param {string} gameId - The game id to build a record for.
         *
         * @returns {object} A discovery record with the install path.
         */
        discoveryByGame: (state, gameId) => ({ path: GAME_ROOT, id: gameId }),
    },
};

const origRequire = Module.prototype.require;

/**
 * Intercept vortex-api requires and answer them with the test stub.
 *
 * @param {string} id - The requested module name.
 *
 * @returns {object} The stub for vortex-api, otherwise the real module.
 */
Module.prototype.require = function (id) {
    if (id === 'vortex-api') {
        return stub;
    }

    return origRequire.call(this, id);
};

const ext = await import('../index.js');

const context = {
    api: {
        /**
         * Return an empty Vortex state for the extension context.
         *
         * @returns {object} An empty state object.
         */
        getState: () => ({}),
    },
    /**
     * Record a game registration.
     *
     * @param {object} spec - The game spec passed to registerGame.
     *
     * @returns {number} The new length of the games array.
     */
    registerGame: (spec) => registered.games.push(spec),
    /**
     * Record an installer registration.
     *
     * @param {string} name - The installer id.
     * @param {number} priority - The installer priority.
     * @param {function(Array.<string>, string): Promise.<object>} test - The installer content test.
     * @param {function(Array.<string>): Promise.<object>} install - The installer instruction builder.
     *
     * @returns {number} The new length of the installers array.
     */
    registerInstaller: (name, priority, test, install) =>
        registered.installers.push({ name, priority, test, install }),
    /**
     * Record a mod type registration.
     *
     * @param {string} id - The mod type id.
     * @param {number} priority - The mod type priority.
     * @param {function(string): boolean} isSupported - The game support predicate.
     * @param {function(object): string} getPath - The mod path resolver.
     * @param {function(Array.<object>): Promise.<boolean>} test - The instruction classifier.
     * @param {object} options - The mod type options.
     *
     * @returns {number} The new length of the modTypes array.
     */
    registerModType: (id, priority, isSupported, getPath, test, options) =>
        registered.modTypes.push({ id, priority, isSupported, getPath, test, options }),
};

/**
 * Read the pixel dimensions of an image (JPEG or PNG) via PowerShell System.Drawing.
 *
 * @param {string} file - The path to the image file.
 *
 * @returns {object} An object with w and h pixel dimensions.
 */
function imageSize(file) {
    const out = execFileSync('powershell', ['-NoProfile', '-Command',
        `Add-Type -AssemblyName System.Drawing; $i=[System.Drawing.Image]::FromFile('${file.replaceAll('\'', '\'\'')}')`
        + `; Write-Output "$($i.Width)x$($i.Height)"; $i.Dispose()`],
    { encoding: 'utf8' }).trim();
    const [w, h] = out.split('x').map(Number);

    return { w, h };
}

/**
 * Exercise every code path of the extension against the real install.
 */
async function run() {
    // 1. main() registers game, mod type and installers and returns true
    assert.strictEqual(ext.default(context), true);
    assert.strictEqual(registered.games.length, 1);
    assert.strictEqual(registered.modTypes.length, 2);
    assert.strictEqual(registered.installers.length, 3);

    const game = registered.games[0];

    assert.strictEqual(game.id, 'gunsofeschaton');
    assert.strictEqual(game.name, 'Guns of Eschaton');
    assert.strictEqual(game.mergeMods, true);
    assert.strictEqual(game.logo, 'gameart.png');
    assert.strictEqual(game.executable(), 'GunsOfEschaton.exe');
    assert.strictEqual(game.queryModPath(), path.join('DG', 'Content', 'Paks', '~mods'));
    assert.strictEqual(game.environment.SteamAPPId, '3734220');
    assert.strictEqual(game.details.steamAppId, '3734220');

    // 2. requiredFiles exist in the real install
    for (const f of game.requiredFiles) {
        assert.ok(fs.existsSync(path.join(GAME_ROOT, f)), `missing requiredFile: ${f}`);
    }

    // 3. gameart.png exists at 640x360 and at most 1 MB (Nexus packaging spec)
    const art = fileURLToPath(new URL('../gameart.png', import.meta.url));

    assert.ok(fs.existsSync(art), 'missing gameart.png');
    const { w, h } = imageSize(art);

    assert.strictEqual(w, 640);
    assert.strictEqual(h, 360);
    assert.ok(fs.statSync(art).size <= 1_024 * 1_024, 'gameart.png exceeds 1 MB');

    // 4. findGame discovers the real game via the stubbed store helper
    const found = await game.queryPath();

    assert.strictEqual(found, GAME_ROOT);

    // 5. setup creates the ~mods folder under a discovery path
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'goe-test-'));

    try {
        await game.setup({ path: tmp });
        assert.ok(fs.existsSync(path.join(tmp, 'DG', 'Content', 'Paks', '~mods')),
            'setup did not create ~mods');
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }

    // 6. mod type: UE4SS mods deploy next to the shipping exe
    const modType = registered.modTypes[0];

    assert.strictEqual(modType.id, 'gunsofeschaton-ue4ss');
    assert.strictEqual(modType.isSupported('gunsofeschaton'), true);
    assert.strictEqual(modType.isSupported('othergame'), false);
    assert.strictEqual(modType.getPath(game), path.join(GAME_ROOT, 'DG', 'Binaries', 'Win64'));
    assert.strictEqual(modType.options.mergeMods, true);

    // 7. pak installer gating
    const pak = registered.installers.find((i) => i.name === 'gunsofeschaton-pak');

    assert.ok(pak !== undefined);
    assert.strictEqual(pak.priority, 25);
    let r = await pak.test(['Mod/MyMod.pak'], 'gunsofeschaton');

    assert.strictEqual(r.supported, true);
    r = await pak.test(['Mod/MyMod.pak'], 'someothergame');
    assert.strictEqual(r.supported, false);
    r = await pak.test(['Mod/readme.txt'], 'gunsofeschaton');
    assert.strictEqual(r.supported, false);

    // 8. pak install flattens a wrapped archive
    let res = await pak.install(['MyMod/MyMod.pak', 'MyMod/readme.txt', 'MyMod/']);

    assert.deepStrictEqual(
        res.instructions.map((i) => i.destination).sort(),
        ['MyMod.pak', 'readme.txt']);

    for (const i of res.instructions) {
        assert.strictEqual(i.type, 'copy');
        assert.ok(!i.destination.includes('\\') && !i.destination.startsWith('/'));
    }

    // 9. pak install of a root-level pak keeps relative structure
    res = await pak.install(['OtherMod.pak', 'textures/a.png']);
    assert.deepStrictEqual(
        res.instructions.map((i) => i.destination).sort(),
        ['OtherMod.pak', 'textures/a.png']);

    // 10. sibling UE5 iostore files travel with the pak
    res = await pak.install(['UE5Mod/UE5Mod.pak', 'UE5Mod/UE5Mod.utoc', 'UE5Mod/UE5Mod.ucas']);
    assert.deepStrictEqual(
        res.instructions.map((i) => i.destination).sort(),
        ['UE5Mod.pak', 'UE5Mod.ucas', 'UE5Mod.utoc']);

    // 11. UE4SS installer gating
    const ue4ss = registered.installers.find((i) => i.name === 'gunsofeschaton-ue4ss');

    assert.ok(ue4ss !== undefined);
    assert.ok(ue4ss.priority < pak.priority, 'UE4SS installer must win ties over pak');
    r = await ue4ss.test(['ue4ss/Mods/AllInOneUI/Scripts/main.lua', 'enabled.txt'], 'gunsofeschaton');
    assert.strictEqual(r.supported, true);
    r = await ue4ss.test(['Mods/ThaiMod/Scripts/main.lua'], 'gunsofeschaton');
    assert.strictEqual(r.supported, true);
    r = await ue4ss.test(['dwmapi.dll', 'ue4ss/UE4SS.dll', 'ue4ss/UE4SS-settings.ini'], 'gunsofeschaton');
    assert.strictEqual(r.supported, true);
    r = await ue4ss.test(['MyMod/MyMod.pak'], 'gunsofeschaton');
    assert.strictEqual(r.supported, false);
    r = await ue4ss.test(['ue4ss/Mods/X/Scripts/main.lua'], 'someothergame');
    assert.strictEqual(r.supported, false);

    // 12. UE4SS install preserves layout and forces the mod type
    res = await ue4ss.install([
        'ue4ss/Mods/AllInOneUI/Scripts/main.lua',
        'ue4ss/Mods/AllInOneUI/Scripts/util.lua',
        'enabled.txt',
        'ue4ss/',
    ]);
    assert.deepStrictEqual(
        res.instructions.filter((i) => i.type === 'copy').map((i) => i.destination).sort(),
        ['enabled.txt', 'ue4ss/Mods/AllInOneUI/Scripts/main.lua', 'ue4ss/Mods/AllInOneUI/Scripts/util.lua']);
    const setType = res.instructions.find((i) => i.type === 'setmodtype');

    assert.ok(setType !== undefined, 'missing setmodtype instruction');
    assert.strictEqual(setType.value, 'gunsofeschaton-ue4ss');

    // 13. wrapper directory is stripped
    res = await ue4ss.install([
        'AllInOneUI/ue4ss/Mods/AllInOneUI/Scripts/main.lua',
        'AllInOneUI/enabled.txt',
    ]);
    assert.deepStrictEqual(
        res.instructions.filter((i) => i.type === 'copy').map((i) => i.destination).sort(),
        ['enabled.txt', 'ue4ss/Mods/AllInOneUI/Scripts/main.lua']);

    // 14. bare Mods/ root is moved under ue4ss/
    res = await ue4ss.install(['Mods/ThaiMod/Scripts/main.lua', 'enabled.txt']);
    assert.deepStrictEqual(
        res.instructions.filter((i) => i.type === 'copy').map((i) => i.destination).sort(),
        ['enabled.txt', 'ue4ss/Mods/ThaiMod/Scripts/main.lua']);

    // 15. a top-level ue4ss/ dir is never treated as a wrapper
    res = await ue4ss.install(['ue4ss/UE4SS.dll', 'ue4ss/Mods/mods.txt', 'dwmapi.dll']);
    assert.deepStrictEqual(
        res.instructions.filter((i) => i.type === 'copy').map((i) => i.destination).sort(),
        ['dwmapi.dll', 'ue4ss/Mods/mods.txt', 'ue4ss/UE4SS.dll']);

    // 16. mod type classification matches UE4SS instructions only
    assert.strictEqual(await modType.test(res.instructions), true);
    res = await pak.install(['UE5Mod/UE5Mod.pak']);
    assert.strictEqual(await modType.test(res.instructions), false);

    // 17. Vortex hands installers OS-native (backslash) paths on Windows
    r = await pak.test(['MyMod\\MyMod.pak'], 'gunsofeschaton');
    assert.strictEqual(r.supported, true);
    res = await pak.install(['MyMod\\MyMod.pak', 'MyMod\\readme.txt', 'MyMod\\']);
    assert.deepStrictEqual(
        res.instructions.map((i) => i.destination).sort(),
        ['MyMod.pak', 'readme.txt']);

    r = await ue4ss.test(['ue4ss\\Mods\\X\\Scripts\\main.lua'], 'gunsofeschaton');
    assert.strictEqual(r.supported, true);
    r = await ue4ss.test(['SomeDir\\'], 'gunsofeschaton');
    assert.strictEqual(r.supported, false);
    res = await ue4ss.install(['Wrapper\\ue4ss\\Mods\\X\\Scripts\\main.lua', 'Wrapper\\enabled.txt']);
    assert.deepStrictEqual(
        res.instructions.filter((i) => i.type === 'copy').map((i) => i.destination).sort(),
        ['enabled.txt', 'ue4ss/Mods/X/Scripts/main.lua']);

    // 18. DLL proxy installer gating
    const dll = registered.installers.find((i) => i.name === 'gunsofeschaton-dll');

    assert.ok(dll !== undefined);
    assert.ok(dll.priority > ue4ss.priority && dll.priority < pak.priority,
        'DLL installer must run between UE4SS and pak');
    r = await dll.test(['version.dll'], 'gunsofeschaton');
    assert.strictEqual(r.supported, true);
    r = await dll.test(['Wrapper/VERSION.DLL'], 'gunsofeschaton');
    assert.strictEqual(r.supported, true);
    r = await dll.test(['version.dll'], 'someothergame');
    assert.strictEqual(r.supported, false);
    r = await dll.test(['MyMod/MyMod.pak'], 'gunsofeschaton');
    assert.strictEqual(r.supported, false);
    r = await dll.test(['ue4ss/UE4SS.dll'], 'gunsofeschaton');
    assert.strictEqual(r.supported, false);
    r = await dll.test(['readme.txt'], 'gunsofeschaton');
    assert.strictEqual(r.supported, false);

    // 19. DLL install strips a wrapper and forces the mod type
    res = await dll.install(['InMenuInv/version.dll', 'InMenuInv/readme.txt', 'InMenuInv/']);
    assert.deepStrictEqual(
        res.instructions.filter((i) => i.type === 'copy').map((i) => i.destination).sort(),
        ['readme.txt', 'version.dll']);
    const dllSetType = res.instructions.find((i) => i.type === 'setmodtype');

    assert.ok(dllSetType !== undefined, 'missing setmodtype instruction');
    assert.strictEqual(dllSetType.value, 'gunsofeschaton-dll');

    // 20. root-level DLL archive keeps its layout
    res = await dll.install(['version.dll']);
    assert.deepStrictEqual(
        res.instructions.filter((i) => i.type === 'copy').map((i) => i.destination),
        ['version.dll']);

    // 21. DLL mod type deploys next to the shipping exe and classifies its own instructions
    const dllType = registered.modTypes.find((t) => t.id === 'gunsofeschaton-dll');

    assert.ok(dllType !== undefined);
    assert.strictEqual(dllType.isSupported('gunsofeschaton'), true);
    assert.strictEqual(dllType.isSupported('othergame'), false);
    assert.strictEqual(dllType.getPath(game), path.join(GAME_ROOT, 'DG', 'Binaries', 'Win64'));
    assert.strictEqual(dllType.options.mergeMods, true);
    assert.strictEqual(await dllType.test(res.instructions), true);
    res = await pak.install(['UE5Mod/UE5Mod.pak']);
    assert.strictEqual(await dllType.test(res.instructions), false);
    res = await ue4ss.install(['ue4ss/UE4SS.dll']);
    assert.strictEqual(await dllType.test(res.instructions), false);

    // 22. Windows backslash paths reach the DLL installer too
    r = await dll.test(['Wrapper\\version.dll'], 'gunsofeschaton');
    assert.strictEqual(r.supported, true);
    res = await dll.install(['Wrapper\\version.dll', 'Wrapper\\']);
    assert.deepStrictEqual(
        res.instructions.filter((i) => i.type === 'copy').map((i) => i.destination),
        ['version.dll']);

    console.info('ALL TESTS PASSED');
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});
