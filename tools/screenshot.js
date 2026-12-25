// Снимки игры через headless Chrome/Edge для визуальной инспекции.
// Запуск: node tools/screenshot.js [выходная_папка]   (SHOT=phone — только один снимок)
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const out = path.resolve(process.argv[2] || path.join(root, 'shots'));
fs.mkdirSync(out, { recursive: true });

const candidates = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
];
const browser = candidates.find((p) => fs.existsSync(p));
if (!browser) { console.error('Chrome/Edge не найден'); process.exit(1); }

const base = 'file:///' + path.join(root, 'index.html').replace(/\\/g, '/');
const shots = [
  ['title.png', '?mute', 1230, 1280],
  ['phone.png', '?level=6&seed=4&bot=casual&warp=46&mute', 500, 1080],
  ['desktop.png', '?level=8&seed=6&bot=casual&warp=50&mute', 1440, 810],
];
const only = process.env.SHOT;
for (const [name, q, w, h] of shots) {
  if (only && !name.startsWith(only)) continue;
  const file = path.join(out, name);
  try { fs.unlinkSync(file); } catch (e) { /* нет файла */ }
  execFileSync(browser, [
    '--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
    `--window-size=${w},${h}`, '--virtual-time-budget=2500',
    `--user-data-dir=${path.join(require('os').tmpdir(), 'elina-shot-profile')}`,
    `--screenshot=${file}`, base + q,
  ], { stdio: 'ignore', timeout: 120000 });
  console.log(fs.existsSync(file) ? 'ok   ' + file : 'FAIL ' + file);
}
