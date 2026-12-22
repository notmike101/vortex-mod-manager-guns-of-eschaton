import path from 'node:path';

import { MODS_DIR, STEAMAPP_ID } from './game.js';
import { fs, util } from './vortex-api.js';

/**
 * Locate the game installation through the Steam store helper.
 *
 * @returns {Promise.<string>} Resolves to the game install path.
 */
export async function findGame() {
    const game = await util.GameStoreHelper.findByAppId([STEAMAPP_ID]);

    return game.gamePath;
}

/**
 * A Vortex discovery record for the installed game.
 *
 * @typedef {object} GameDiscovery
 * @property {string} path - The game install path.
 */

/**
 * Create the ~mods folder inside a discovered installation.
 *
 * @param {GameDiscovery} discovery - The Vortex discovery record.
 *
 * @returns {Promise} Resolves once the folder exists.
 */
export function prepareForModding(discovery) {
    return fs.ensureDirWritableAsync(path.join(discovery.path, MODS_DIR));
}
