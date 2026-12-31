import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {catalog as publicCatalog, translate as publicTranslate} from '../dist/assets/i18n-public.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const size = file => fs.statSync(path.join(root, file)).size;

test('public pages stay within strict stylesheet and script request budgets', () => {
  for (const locale of ['en', 'zh', 'ru', 'ja']) {
    for (const route of ['', 'about/', 'links/', 'notes/', 'projects/', 'resources/']) {
      const html = read(`dist/${locale}/${route}index.html`);
      const stylesheets = html.match(/<link\b[^>]*rel="stylesheet"[^>]*>/g) || [];
      assert.ok(stylesheets.length <= 2, `${locale}/${route}: expected <=2 stylesheets, got ${stylesheets.length}`);
      assert.doesNotMatch(html, /\/assets\/i18n\.js/, `${locale}/${route}: must not load 140KB full studio i18n catalog`);
      assert.match(html, /<script type="module" src="\/assets\/site\.bundle\.js\?v=[a-f0-9]+"><\/script>/);
    }
    const foodMap = read(`dist/${locale}/food-map/index.html`);
    const foodStyles = foodMap.match(/<link\b[^>]*rel="stylesheet"[^>]*>/g) || [];
    assert.ok(foodStyles.length <= 3, `${locale}/food-map: expected <=3 stylesheets, got ${foodStyles.length}`);
    assert.doesNotMatch(foodMap, /\/assets\/i18n\.js/, `${locale}/food-map: must use compact public i18n runtime`);
  }
});

test('first-screen rendering has no artificial 600ms delay, cross-doc view-transition blocking, or lazy hero art', () => {
  const bundleCss = read('dist/assets/site.bundle.css');
  assert.doesNotMatch(bundleCss, /@view-transition\s*\{/, 'cross-document @view-transition causes navigation stalls and AbortError');
  assert.doesNotMatch(bundleCss, /animation-delay:\s*600ms/, 'no artificial 600ms content delay');
  assert.ok(size('dist/assets/site.bundle.css') < 76 * 1024, 'site.bundle.css stayed compact');
  assert.ok(size('dist/assets/site.bundle.js') < 28 * 1024, `site.bundle.js too large: ${size('dist/assets/site.bundle.js')} B`);
  assert.ok(size('dist/assets/i18n-public.js') < 20 * 1024, `i18n-public.js too large: ${size('dist/assets/i18n-public.js')} B`);

  for (const locale of ['en', 'zh', 'ru', 'ja']) {
    const home = read(`dist/${locale}/index.html`);
    const heroImg = home.match(/<img\b[^>]*class="hero-art"[^>]*>/);
    assert.ok(heroImg, `${locale} home missing hero-art`);
    assert.doesNotMatch(heroImg[0], /loading="lazy"/, `${locale} hero-art must not be lazy-loaded`);
    assert.match(heroImg[0], /fetchpriority="high"/, `${locale} hero-art should prioritize LCP`);
  }
});

test('compact public i18n runtime covers every public client translation key across all 4 locales', () => {
  const full = JSON.parse(read('content/ui.json'));
  for (const file of ['dist/assets/motion.js', 'dist/assets/theme.js', 'dist/assets/companions.js', 'dist/assets/community.js', 'dist/assets/food-map.js']) {
    for (const [, key] of read(file).matchAll(/\bt\('([^']+)'/g)) {
      for (const locale of ['en', 'zh', 'ru', 'ja']) {
        assert.equal(publicCatalog[locale][key], full[locale][key], `missing ${locale}:${key} from ${file}`);
      }
    }
  }
  assert.equal(publicTranslate('Use dark theme', {}, 'zh'), full.zh['Use dark theme']);
});

test('avatars and companion portraits stay within strict transfer budgets', () => {
  assert.ok(size('dist/assets/avatar-cute.jpg') <= 25 * 1024, 'avatar-cute.jpg should stay <= 25 KB');
  assert.ok(size('dist/favicon.jpg') <= 25 * 1024, 'favicon.jpg should stay <= 25 KB');
  assert.ok(size('dist/assets/avatar-portrait.jpg') <= 65 * 1024, 'avatar-portrait.jpg should stay <= 65 KB');

  const compDir = path.join(root, 'dist/assets/companions');
  let compTotal = 0;
  for (const entry of fs.readdirSync(compDir)) {
    const bytes = fs.statSync(path.join(compDir, entry)).size;
    compTotal += bytes;
    assert.ok(bytes <= 95 * 1024, `companion asset ${entry} too large: ${bytes} B`);
  }
  assert.ok(compTotal <= 400 * 1024, `companions directory total too large: ${compTotal} B`);
});

test('static asset caching rules exist in _headers without weakening security headers', () => {
  const headers = read('dist/_headers');
  assert.match(headers, /Content-Security-Policy:/);
  assert.match(headers, /X-Frame-Options: DENY/);
  assert.match(headers, /\/assets\/\*\r?\n\s+Cache-Control: public, max-age=86400, stale-while-revalidate=604800/);
  assert.match(headers, /\/assets\/site\.bundle\.css\r?\n\s+Cache-Control: public, max-age=31536000, immutable/);
  assert.match(headers, /\/assets\/site\.bundle\.js\r?\n\s+Cache-Control: public, max-age=31536000, immutable/);
  assert.doesNotMatch(headers, /\/assets\/i18n-public\.js\r?\n\s+Cache-Control:[^\n]*immutable/, 'unversioned i18n-public.js must not be marked immutable');
});

test('performance test file uses pure LF line endings', () => {
  const selfBytes = fs.readFileSync(fileURLToPath(import.meta.url));
  assert.equal(selfBytes.includes(0x0d), false, 'tests/performance.test.mjs must use pure LF');
});
