import { GAME_ID } from './game.js';
import { findWrapperDir, toPosix } from './utils.js';

/* UE4SS installer: deploy UE4SS loader/mod archives into DG/Binaries/Win64.
   UE4SS (v4) mods live next to the shipping exe. */
export const UE4SS_MODTYPE = 'gunsofeschaton-ue4ss';

/**
 * @typedef {object} InstallerTestResult
 * @property {boolean} supported - True when the archive contains UE4SS files.
 * @property {Array.<string>} requiredFiles - Files that must be present; always empty.
 */

/**
 * @typedef {object} InstallerInstruction
 * @property {string} type - Either 'copy' or 'setmodtype'.
 * @property {string} [source] - The path inside the archive (copy instructions).
 * @property {string} [destination] - The deployed path (copy instructions).
 * @property {string} [value] - The mod type id (setmodtype instructions).
 */

/**
 * @typedef {object} InstallResult
 * @property {Array.<InstallerInstruction>} instructions - The deploy instructions.
 */

/**
 * Test whether a file belongs to a UE4SS loader/mod archive layout.
 *
 * @param {string} file - POSIX-normalized file path.
 *
 * @returns {boolean} True when the file is part of the UE4SS layout.
 */
export function isUE4SSFile(file) {
    const lower = toPosix(file).toLowerCase();

    return lower.startsWith('ue4ss/')
        || lower.startsWith('mods/')
        || lower === 'ue4ss.dll' || lower.endsWith('/ue4ss.dll')
        || lower === 'ue4ss-settings.ini' || lower.endsWith('/ue4ss-settings.ini')
        || /(^|\/)scripts\/[^/]+\.lua$/.test(lower)
        || lower === 'enabled.txt' || lower.endsWith('/enabled.txt');
}

/**
 * Test whether an archive contains UE4SS loader or mod files.
 *
 * @param {Array.<string>} files - The archive file list.
 * @param {string} gameId - The game being installed into.
 *
 * @returns {Promise.<InstallerTestResult>} Resolves to a Vortex installer test result.
 */
export function testUE4SSContent(files, gameId) {
    const supported = gameId === GAME_ID
        && files.some((file) => {
            const posix = toPosix(file);

            return !posix.endsWith('/') && isUE4SSFile(posix);
        });

    return Promise.resolve({
        supported,
        requiredFiles: [],
    });
}

/**
 * Build copy instructions deploying UE4SS files into DG/Binaries/Win64.
 *
 * @param {Array.<string>} files - The archive file list.
 *
 * @returns {Promise.<InstallResult>} Resolves to an object of copy instructions.
 */
export function installUE4SSContent(files) {
    const normalized = files.map(toPosix);
    const entries = normalized.filter((file) => !file.endsWith('/'));

    const prefix = findWrapperDir(entries);

    const instructions = entries
        .filter((file) => file.startsWith(prefix))
        .map((file) => {
            let destination = file.substring(prefix.length);

            /* UE4SS v4 loads mods from ue4ss/Mods; archives sometimes carry a
               bare Mods/ root instead - move it under ue4ss/. */
            if (destination.toLowerCase().startsWith('mods/')) {
                destination = `ue4ss/${destination}`;
            }

            return {
                type: 'copy',
                source: file,
                destination,
            };
        });

    instructions.push({ type: 'setmodtype', value: UE4SS_MODTYPE });

    return Promise.resolve({ instructions });
}

/**
 * Test whether instructions only touch the UE4SS mod layout.
 *
 * @param {Array.<InstallerInstruction>} instructions - Vortex installer instructions.
 *
 * @returns {boolean} True when every instruction targets the UE4SS layout.
 */
export function isUE4SSInstruction(instructions) {
    return instructions.some((instr) => {
        if (instr.type !== 'copy') {
            return false;
        }

        const dest = toPosix(String(instr.destination)).toLowerCase();

        return dest.startsWith('ue4ss/')
            || /(^|\/)scripts\/[^/]+\.lua$/.test(dest)
            || dest.endsWith('enabled.txt');
    });
}
