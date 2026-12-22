import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = join(process.cwd(), 'apps', 'web', 'dist');
const html = join(dist, 'index.html');
if (!existsSync(html)) throw new Error('Web build not found. Run npm run web:build first.');
const source = readFileSync(html, 'utf8');
if (!source.includes('<div id="app">')) throw new Error('App mount is missing from the web build.');
const assets = [...source.matchAll(/(?:src|href)="([^"]+assets[^"]+)"/g)].map(match => match[1]);
if (!assets.length) throw new Error('No compiled web assets found.');
for (const asset of assets) if (!existsSync(join(dist, asset.replace(/^\//, '')))) throw new Error(`Missing compiled asset: ${asset}`);
console.log(`Web smoke test passed: ${assets.length} compiled assets verified.`);
