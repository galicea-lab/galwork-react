//  bundel ESM + CJS; biblioteki aplikacji zostają zewnętrzne
// (jedna kopia React, Redux i Next w aplikacji).
// Importy z `next` piszemy z rozszerzeniem (`next/link.js`): pakiet `next` nie ma
// mapy `exports`, więc Node w trybie ESM (SSR Next.js) nie rozwiąże `next/link`.
import { build } from 'esbuild';

const shared = {
  entryPoints: ['src/index.ts'],
  bundle: true,
  sourcemap: true,
  target: 'es2020',
  jsx: 'automatic',
  external: [
    'react',
    'react/jsx-runtime',
    'react-dom',
    'react-dom/*',
    'next',
    'next/*',
    'react-redux',
    '@reduxjs/toolkit',
    'axios',
    '@rjsf/*',
    '@iconify/react',
    '@galicea-lab/rjsf-widgets',
  ],
};

await build({ ...shared, format: 'esm', outfile: 'dist/index.mjs' });
await build({ ...shared, format: 'cjs', outfile: 'dist/index.js' });
