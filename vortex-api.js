import { createRequire } from 'node:module';

/* Vortex injects the runtime API by patching Module.prototype.require, which
   ESM imports cannot observe, so bridge through the CJS resolver instead. */
const nodeRequire = createRequire(import.meta.url);

export const { fs, util, selectors } = nodeRequire('vortex-api');
