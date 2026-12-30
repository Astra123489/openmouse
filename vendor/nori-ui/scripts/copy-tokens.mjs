import { copyFileSync, mkdirSync } from 'node:fs';

mkdirSync('dist', { recursive: true });
copyFileSync('src/styles/tokens.css', 'dist/tokens.css');
console.log('Copied tokens.css -> dist/tokens.css');
