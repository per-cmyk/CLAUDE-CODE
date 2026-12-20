// Copies the three.js files the page loads into site/vendor (not committed).
import { mkdirSync, copyFileSync } from 'node:fs';
const v = new URL('../site/vendor/', import.meta.url), t = new URL('../node_modules/three/', import.meta.url);
mkdirSync(v, { recursive: true });
for (const [from, to] of [
  ['build/three.module.min.js', 'three.module.min.js'],
  ['examples/jsm/controls/OrbitControls.js', 'OrbitControls.js'],
  ['examples/jsm/environments/RoomEnvironment.js', 'RoomEnvironment.js'],
]) copyFileSync(new URL(from, t), new URL(to, v));
console.log('vendor files copied');
