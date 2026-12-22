import path from 'node:path';

import { MODS_DIR, STEAMAPP_ID } from './game.js';
import { fs, util } from './vortex-api.js';

/**
 * Locate the game installation through the Steam store helper.
 *
 * @returns {Promise.<string>} Resolves to the game install path.
 */
export function findGame() {
    return util.GameStoreHelper.findByAppId([STEAMAPP_ID])
        .then((game) => game.gamePath);
}

/**
 * Create the ~mods folder inside a discovered installation.
 *
 * @param {object} discovery - The Vortex discovery record.
 *
 * @returns {Promise} Resolves once the folder exists.
 */
export function prepareForModding(discovery) {
    return fs.ensureDirWritableAsync(path.join(discovery.path, MODS_DIR));
}
