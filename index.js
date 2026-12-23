import path from 'node:path';

import { findGame, prepareForModding } from './discovery.js';
import { DLL_MODTYPE, installDLLContent, isDLLInstruction, testDLLContent } from './dll.js';
import {
    BINARIES_DIR,
    GAME_ID,
    LAUNCHER_EXE,
    MODS_DIR,
    SHIPPING_EXE,
    STEAMAPP_ID,
} from './game.js';
import { installPakContent, testPakContent } from './paks.js';
import { UE4SS_MODTYPE, installUE4SSContent, isUE4SSInstruction, testUE4SSContent } from './ue4ss.js';
import { selectors, util } from './vortex-api.js';

/**
 * The subset of Vortex's extension context this extension uses.
 *
 * @typedef {object} VortexContext
 * @property {{getState: function(): object}} api - The Vortex API facade.
 * @property {function(object): void} registerGame - Registers a game definition.
 * @property {function(string, number, function(string): boolean, function(object): string, function(Array.<object>): Promise.<boolean>, object): void} registerModType - Registers a mod type.
 * @property {function(string, number, function(Array.<string>, string): Promise.<object>, function(Array.<string>): Promise.<object>): void} registerInstaller - Registers an installer.
 */

/**
 * Register the game, mod types and installers with Vortex.
 *
 * @param {VortexContext} context - The Vortex extension context.
 *
 * @returns {boolean} True once registration is complete.
 */
export default function main(context) {
    context.registerGame({
        id: GAME_ID,
        name: 'Guns of Eschaton',
        mergeMods: true,
        queryPath: findGame,
        supportedTools: [],
        /**
         * Return the mod deployment folder relative to the install path.
         *
         * @returns {string} The relative ~mods directory.
         */
        queryModPath: () => MODS_DIR,
        logo: 'gameart.png',
        /**
         * Return the game launcher executable file name.
         *
         * @returns {string} The launcher executable name.
         */
        executable: () => LAUNCHER_EXE,
        requiredFiles: [
            LAUNCHER_EXE,
            SHIPPING_EXE,
        ],
        setup: prepareForModding,
        environment: {
            SteamAPPId: STEAMAPP_ID,
        },
        details: {
            steamAppId: STEAMAPP_ID,
        },
    });

    context.registerModType(
        UE4SS_MODTYPE,
        100,
        (gameId) => gameId === GAME_ID,
        () => {
            const discovery = selectors.discoveryByGame(context.api.getState(), GAME_ID);

            return path.join(discovery.path, BINARIES_DIR);
        },
        util.toBlue((instructions) => Promise.resolve(isUE4SSInstruction(instructions))),
        {
            name: 'UE4SS Mod',
            mergeMods: true,
        },
    );

    context.registerModType(
        DLL_MODTYPE,
        100,
        (gameId) => gameId === GAME_ID,
        () => {
            const discovery = selectors.discoveryByGame(context.api.getState(), GAME_ID);

            return path.join(discovery.path, BINARIES_DIR);
        },
        util.toBlue((instructions) => Promise.resolve(isDLLInstruction(instructions))),
        {
            name: 'DLL Proxy',
            mergeMods: true,
        },
    );

    context.registerInstaller('gunsofeschaton-ue4ss', 22, testUE4SSContent, installUE4SSContent);
    context.registerInstaller('gunsofeschaton-dll', 23, testDLLContent, installDLLContent);
    context.registerInstaller('gunsofeschaton-pak', 25, testPakContent, installPakContent);

    return true;
}
