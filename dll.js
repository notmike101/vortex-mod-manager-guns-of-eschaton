import path from 'node:path';

import { GAME_ID } from './game.js';
import { findWrapperDir, toPosix } from './utils.js';

/* DLL proxy installer: deploy proxy DLLs (version.dll) into DG/Binaries/Win64.
   DLL proxy mods (e.g. version.dll) are loaded by Windows from the shipping
   exe's directory, so they deploy to the same folder. */
const DLL_PROXY_FILES = ['version.dll'];

export const DLL_MODTYPE = 'gunsofeschaton-dll';

/**
 * @typedef {object} InstallerTestResult
 * @property {boolean} supported - True when the archive contains DLL proxy files.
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
 * Test whether a file is a DLL proxy module.
 *
 * @param {string} file - POSIX-normalized file path.
 *
 * @returns {boolean} True when the file is a known DLL proxy.
 */
export function isDLLProxyFile(file) {
    const lower = toPosix(file).toLowerCase();

    return DLL_PROXY_FILES.includes(path.posix.basename(lower));
}

/**
 * Test whether an archive contains DLL proxy files for this game.
 *
 * @param {Array.<string>} files - The archive file list.
 * @param {string} gameId - The game being installed into.
 *
 * @returns {Promise.<InstallerTestResult>} Resolves to a Vortex installer test result.
 */
export function testDLLContent(files, gameId) {
    const supported = gameId === GAME_ID
        && files.some((file) => !toPosix(file).endsWith('/') && isDLLProxyFile(file));

    return Promise.resolve({
        supported,
        requiredFiles: [],
    });
}

/**
 * Build copy instructions deploying proxy DLLs into DG/Binaries/Win64.
 *
 * @param {Array.<string>} files - The archive file list.
 *
 * @returns {Promise.<InstallResult>} Resolves to an object of copy instructions.
 */
export function installDLLContent(files) {
    const normalized = files.map(toPosix).filter((file) => !file.endsWith('/'));

    const prefix = findWrapperDir(normalized);

    const instructions = normalized
        .filter((file) => file.startsWith(prefix))
        .map((file) => ({
            type: 'copy',
            source: file,
            destination: file.substring(prefix.length),
        }));

    instructions.push({ type: 'setmodtype', value: DLL_MODTYPE });

    return Promise.resolve({ instructions });
}

/**
 * Test whether all copy instructions target DLL proxy files.
 *
 * @param {Array.<InstallerInstruction>} instructions - Vortex installer instructions.
 *
 * @returns {boolean} True when every copy instruction is a DLL proxy.
 */
export function isDLLInstruction(instructions) {
    return instructions.some((instr) => {
        if (instr.type !== 'copy') {
            return false;
        }

        return isDLLProxyFile(String(instr.destination));
    });
}
