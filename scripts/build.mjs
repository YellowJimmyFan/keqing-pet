import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

const shared = { bundle: true, logLevel: 'warning', charset: 'utf8' };

await Promise.all([
  // 主进程
  build({
    ...shared,
    entryPoints: [path.join(root, 'app/main.ts')],
    outfile: path.join(dist, 'main.js'),
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    external: ['electron'],
  }),
  // preload（只暴露白名单 IPC）
  build({
    ...shared,
    entryPoints: [path.join(root, 'app/preload.ts')],
    outfile: path.join(dist, 'preload.js'),
    platform: 'node',
    format: 'cjs',
    target: 'node22',
    external: ['electron'],
  }),
  // 桌宠渲染页
  build({
    ...shared,
    entryPoints: [path.join(root, 'src/pet/index.ts')],
    outfile: path.join(dist, 'pet.js'),
    platform: 'browser',
    format: 'iife',
    target: 'chrome120',
  }),
  // 设置渲染页
  build({
    ...shared,
    entryPoints: [path.join(root, 'src/settings/index.ts')],
    outfile: path.join(dist, 'settings.js'),
    platform: 'browser',
    format: 'iife',
    target: 'chrome120',
  }),
]);

const staticFiles = [
  ['src/pet/index.html', 'pet.html'],
  ['src/pet/pet.css', 'pet.css'],
  ['src/settings/index.html', 'settings.html'],
  ['src/settings/settings.css', 'settings.css'],
];
for (const [from, to] of staticFiles) {
  await cp(path.join(root, from), path.join(dist, to));
}

console.log('[build] 完成：dist/（main.js、preload.js、pet.*、settings.*）');
