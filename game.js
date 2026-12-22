import path from 'node:path';

// Nexus Mods domain for this game: nexusmods.com/gunsofeschaton
export const GAME_ID = 'gunsofeschaton';

// Steam Application ID (https://steamdb.info/app/3734220/)
export const STEAMAPP_ID = '3734220';

// Unreal Engine 5 game: content lives under DG/, mods are .pak files in DG/Content/Paks
export const PAKS_DIR = path.join('DG', 'Content', 'Paks');
export const MODS_DIR = path.join(PAKS_DIR, '~mods');
export const SHIPPING_EXE = path.join('DG', 'Binaries', 'Win64', 'GunsOfEschaton-Win64-Shipping.exe');
export const BINARIES_DIR = path.join('DG', 'Binaries', 'Win64');
export const LAUNCHER_EXE = 'GunsOfEschaton.exe';
