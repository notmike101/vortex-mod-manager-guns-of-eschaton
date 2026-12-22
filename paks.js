import path from 'node:path';

import { GAME_ID } from './game.js';
import { toPosix } from './utils.js';

// .pak installer: deploy pak files (and siblings) into DG/Content/Paks/~mods
const MOD_FILE_EXT = '.pak';

/**
 * @typedef {object} InstallerTestResult
 * @property {boolean} supported - True when the archive contains .pak files.
 * @property {Array.<string>} requiredFiles - Files that must be present; always empty.
 */

/**
 * @typedef {object} InstallerInstruction
 * @property {'copy'} type - Always 'copy' for pak installs.
 * @property {string} source - The path inside the archive.
 * @property {string} destination - The path inside ~mods.
 */

/**
 * @typedef {object} InstallResult
 * @property {Array.<InstallerInstruction>} instructions - The copy instructions.
 */

/**
 * Test whether an archive contains .pak mod files for this game.
 *
 * @param {Array.<string>} files - The archive file list.
 * @param {string} gameId - The game being installed into.
 *
 * @returns {Promise.<InstallerTestResult>} Resolves to a Vortex installer test result.
 */
export function testPakContent(files, gameId) {
    const supported = gameId === GAME_ID
        && files.some((file) => path.posix.extname(toPosix(file)).toLowerCase() === MOD_FILE_EXT);

    return Promise.resolve({
        supported,
        requiredFiles: [],
    });
}

/**
 * Build copy instructions deploying the .pak and its siblings into ~mods.
 *
 * @param {Array.<string>} files - The archive file list.
 *
 * @returns {Promise.<InstallResult>} Resolves to an object of copy instructions.
 */
export function installPakContent(files) {
    /* Deploy everything found at the level of the first .pak in the archive
       (strips any wrapping folder so the .pak ends up directly in ~mods).
       Vortex builds the file list from the extracted tree with OS-native
       separators, so normalize to POSIX before any prefix math. */
    const normalized = files.map(toPosix).filter((file) => !file.endsWith('/'));
    const modFile = normalized.find((file) => path.posix.extname(file).toLowerCase() === MOD_FILE_EXT);
    const rootPath = path.posix.dirname(modFile);
    const prefix = (rootPath === '.' || rootPath === '') ? '' : `${rootPath}/`;

    const filtered = normalized.filter((file) => file.startsWith(prefix));

    const instructions = filtered.map((file) => ({
        type: 'copy',
        source: file,
        destination: file.substring(prefix.length),
    }));

    return Promise.resolve({ instructions });
}
