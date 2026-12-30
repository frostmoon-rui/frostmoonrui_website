import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pageFiles = {en: 'pages.json', zh: 'pages.zh.json', ru: 'pages.ru.json', ja: 'pages.ja.json'};
const pages = Object.fromEntries(Object.entries(pageFiles).map(([locale, file]) => [
  locale,
  JSON.parse(fs.readFileSync(path.join(root, 'content', file), 'utf8')),
]));
const ui = JSON.parse(fs.readFileSync(path.join(root, 'content', 'ui.json'), 'utf8'));

// Each locale keeps one public name for Astrofall Observatory. The variants are
// earlier literal translations that drifted away from the published titles.
const observatoryName = {
  zh: {token: '夜间天文台', variants: ['星坠天文台']},
  ru: {token: 'Звездопада', variants: ['Ночной обсерватори', 'Обсерватория Звездопад»']},
  ja: {token: '星墜ちの天文台', variants: ['夜の天文台', '星墜の天文台']},
};

const cjk = '\\u3040-\\u30ff\\u3400-\\u9fff';

function localeText(locale) {
  return JSON.stringify(pages[locale]) + JSON.stringify(ui[locale]);
}

test('Astrofall Observatory keeps one localized name per language', () => {
  for (const [locale, {token, variants}] of Object.entries(observatoryName)) {
    const note = pages[locale].find((entry) => entry.path === 'notes/astrofall-playtest');
    assert.ok(note, `${locale} playtest note exists`);
    assert.ok(note.title.includes(token), `${locale} title uses ${token}`);
    for (const key of ['Astrofall public playtest', 'Astrofall Observatory project']) {
      if (ui[locale][key] && /天文台|бсерватор/.test(ui[locale][key])) {
        assert.ok(ui[locale][key].includes(token), `${locale} studio label "${key}" uses ${token}`);
      }
    }
    const text = localeText(locale);
    for (const variant of variants) {
      assert.equal(text.includes(variant), false, `${locale} content still uses "${variant}"`);
    }
  }
});

test('Chinese and Japanese copy has no stray ASCII spaces between CJK sentences or links', () => {
  const afterStop = new RegExp(`[。！？] +(?=[${cjk}])`);
  const aroundLink = new RegExp(`[${cjk}]</a> +[${cjk}]|[，、] +<a\\b[^>]*>[${cjk}]`);
  for (const locale of ['zh', 'ja']) {
    for (const entry of pages[locale]) {
      const body = typeof entry.body === 'string' ? entry.body : JSON.stringify(entry.body);
      assert.doesNotMatch(body, afterStop, `${locale} ${entry.path} has a space after a full-width stop`);
      assert.doesNotMatch(body, aroundLink, `${locale} ${entry.path} has a stray space around a link`);
    }
  }
});

test('all panel notes separate monitoring from optional writes and name a default route',()=>{
  for(const [locale, entries] of Object.entries(pages)){
    const note=entries.find(page=>page.path==='notes/pi-gmn-panel');
    assert.match(note.body,/GMN_PANEL_CONTROLS=1/);
    const html=fs.readFileSync(path.join(root,'dist',locale,note.path,'index.html'),'utf8');
    assert.ok(html.includes('hreflang="x-default" href="https://frostmoonrui.com/notes/pi-gmn-panel/"'));
  }
});
