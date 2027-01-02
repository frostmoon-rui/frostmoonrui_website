import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const readBytes = (rel) => fs.readFileSync(path.join(root, rel));

const COOP_HASH_FILES = [
  'client.mjs',
  'motion.mjs',
  'arena.mjs',
  'style.css',
  'legacy-arena.mjs',
  'legacy-render.mjs',
  'legacy-platform-levels.mjs',
  'expansion-arena.mjs',
  'expansion-maps.mjs',
  'expansion-render.mjs',
];

function expectedCoOpRevision() {
  const hash = crypto.createHash('sha256');
  for (const file of COOP_HASH_FILES) {
    hash.update(read(`dist/play/astrofall/co-op/${file}`).replace(/\r\n/g, '\n'));
  }
  return hash.digest('hex').slice(0, 12);
}

test('embedded Astrofall exploration and co-op assets include mobile touch and safe-area guards', () => {
  const gameCssRel = 'dist/assets/night-observatory/exploration/game.css';
  const coopCssRel = 'dist/play/astrofall/co-op/style.css';
  const coopHtmlRel = 'dist/play/astrofall/co-op/index.html';

  for (const rel of [gameCssRel, coopCssRel, coopHtmlRel, 'dist/play/astrofall/co-op/client.mjs']) {
    assert.equal(readBytes(rel).includes(0x0d), false, `${rel} must use pure LF`);
  }

  const gameCss = read(gameCssRel);
  assert.match(gameCss, /overscroll-behavior:\s*none/);
  assert.match(gameCss, /touch-action:\s*manipulation/);
  assert.match(gameCss, /-webkit-touch-callout:\s*none/);

  const coopCss = read(coopCssRel);
  for (const token of [
    'overscroll-behavior:none',
    'touch-action:manipulation',
    'env(safe-area-inset-top)',
    'env(safe-area-inset-right)',
    'env(safe-area-inset-bottom)',
    'env(safe-area-inset-left)',
    '#reconnect',
    '-webkit-touch-callout:none',
  ]) {
    assert.ok(coopCss.includes(token), `co-op style.css missing ${token}`);
  }

  const coopHtml = read(coopHtmlRel);
  assert.match(coopHtml, /id="room"[^>]*autocapitalize="none"/);
  assert.match(coopHtml, /id="room"[^>]*autocorrect="off"/);
  assert.match(coopHtml, /id="room"[^>]*spellcheck="false"/);
  assert.match(coopHtml, /id="reconnect"[^>]*hidden/);
});

test('embedded co-op client keeps room normalization and four-locale exponential reconnect', () => {
  const client = read('dist/play/astrofall/co-op/client.mjs');
  assert.match(client, /function normalizeRoomCode\(raw\)/);
  assert.match(client, /RECONNECT_DELAYS_MS=\[1000,2000,4000,8000\]/);
  assert.match(client, /RECONNECT_JITTER_RATIO=0\.15/);
  assert.match(client, /function reconnectDelayWithJitter\(/);
  assert.match(client, /document\.addEventListener\('visibilitychange'/);
  assert.match(client, /window\.addEventListener\('online'/);
  assert.match(client, /window\.addEventListener\('offline'/);
  assert.match(client, /window\.addEventListener\('pagehide'/);

  const copyBlock = client.match(/const reconnectCopy=\{([\s\S]*?)\};/);
  assert.ok(copyBlock, 'client.mjs missing reconnectCopy table');
  for (const locale of ['en', 'zh', 'ru', 'ja']) {
    const match = copyBlock[1].match(new RegExp(`${locale}:\\[([^\\]]+)\\]`));
    assert.ok(match, `reconnectCopy missing ${locale}`);
    const entries = [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
    assert.equal(entries.length, 4, `${locale} reconnectCopy must define 4 strings`);
  }
});

test('all four localized co-op pages point at the current coOpRevision hash', () => {
  const rev = expectedCoOpRevision();
  for (const locale of ['en', 'zh', 'ru', 'ja']) {
    const html = read(`dist/${locale}/play/astrofall/co-op/index.html`);
    assert.ok(html.includes(`/play/astrofall/co-op/style.css?v=${rev}`), `${locale} style.css hash mismatch`);
    assert.ok(html.includes(`/play/astrofall/co-op/client.mjs?v=${rev}`), `${locale} client.mjs hash mismatch`);
    assert.ok(html.includes('id="reconnect"'), `${locale} co-op page missing #reconnect button`);
    assert.equal(readBytes(`dist/${locale}/play/astrofall/co-op/index.html`).includes(0x0d), false, `${locale} co-op html must be LF`);
  }
});

test('astrofall-coop-sync test uses pure LF line endings', () => {
  assert.equal(fs.readFileSync(fileURLToPath(import.meta.url)).includes(0x0d), false);
});
