/**
 * Normalize OS-native path separators to POSIX forward slashes.
 *
 * @param {string} file - Path as reported by Vortex.
 *
 * @returns {string} The path using forward slashes.
 */
export function toPosix(file) {
    return file.replaceAll('\\', '/');
}

/**
 * Determine the wrapper directory to strip from archive entries. A single
 * top-level directory is stripped unless it is part of the expected layout.
 *
 * @param {Array.<string>} entries - File entries without directory markers.
 *
 * @returns {string} The wrapper prefix with trailing slash, or '' for none.
 */
export function findWrapperDir(entries) {
    if (entries.length === 0) {
        return '';
    }

    const top = entries[0].split('/')[0];

    if (entries.every((file) => file.startsWith(`${top}/`))) {
        const lower = top.toLowerCase();

        if (lower !== 'ue4ss' && lower !== 'mods') {
            return `${top}/`;
        }
    }

    return '';
}
