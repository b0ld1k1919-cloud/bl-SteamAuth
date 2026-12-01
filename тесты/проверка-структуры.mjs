import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANG } from '../настройки/переводы.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
if (manifest.name !== 'bl-SteamAuth' || manifest.action.default_title !== 'bl-SteamAuth') {
  throw new Error('Extension title must be bl-SteamAuth');
}
if (manifest.action.default_popup) {
  throw new Error('Toolbar click must open the app directly, without a popup');
}
const files = new Set();

function requireFile(file, from = root) {
  const absolute = resolve(from, file);
  if (!(absolute === root || absolute.startsWith(root + sep)) || !existsSync(absolute)) {
    throw new Error(`Missing extension resource: ${file} (from ${from})`);
  }
  files.add(absolute);
  return absolute;
}

const app = requireFile('расширение/страницы/главная.html');
const worker = requireFile(manifest.background.service_worker);
for (const icon of Object.values({ ...manifest.icons, ...manifest.action.default_icon })) requireFile(icon);

for (const html of [app]) {
  const content = readFileSync(html, 'utf8');
  for (const match of content.matchAll(/\b(?:src|href)="([^"]+)"/g)) {
    if (!match[1].startsWith('#') && !match[1].includes('://')) requireFile(match[1], dirname(html));
  }
  for (const match of content.matchAll(/data-i18n(?:-ph)?="([^"]+)"/g)) {
    for (const language of ['ru', 'en']) {
      if (!LANG[language]?.[match[1]]) throw new Error(`Missing ${language} translation: ${match[1]}`);
    }
  }
}

const scripts = [worker, requireFile('расширение/скрипты/приложение.js')];
const scannedScripts = new Set();
while (scripts.length) {
  const script = scripts.pop();
  if (scannedScripts.has(script)) continue;
  scannedScripts.add(script);
  const content = readFileSync(script, 'utf8');
  for (const match of content.matchAll(/(?:from\s*|import\s*\(|importScripts\s*\()["'](\.{1,2}\/[^"']+)["']/g)) {
    const dependency = requireFile(match[1], dirname(script));
    if (dependency.endsWith('.js') && !scannedScripts.has(dependency)) scripts.push(dependency);
  }
}

const background = readFileSync(worker, 'utf8');
for (const match of background.matchAll(/chrome\.runtime\.getURL\("([^"]+)"\)/g)) requireFile(match[1]);

console.log(`Extension resources OK (${files.size} files checked)`);
