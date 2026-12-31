import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pageFiles = {en: 'content/pages.json', zh: 'content/pages.zh.json', ru: 'content/pages.ru.json', ja: 'content/pages.ja.json'};
const readJson = (rel, base = root) => JSON.parse(fs.readFileSync(path.join(base, rel), 'utf8'));

// Generated-sounding filler that must never come back. The list covers the
// phrases the three de-AI lanes agreed to remove from pages, site.json and ui.json.
const BANNED_CLICHES = [
  'HELLO, WANDERER',
  'Built slowly. Kept simple.',
  '一隅自留地',
  '呼吸感',
  '慢慢生长',
  '安静一点，好奇多一点',
  '静かな場所に、小さな好奇心を',
];

const MAX_MIDDOTS_PER_HEADING = 1; // titles and descriptions only

function leadOf(body) {
  const match = /<p class="lead">([\s\S]*?)<\/p>/.exec(String(body ?? ''));
  return match ? match[1] : '';
}

function auditLocaleContent(locale, pages, issues) {
  const add = (scope, message) => issues.push({locale, scope, message});
  for (const entry of pages) {
    const title = String(entry.title ?? '');
    const description = String(entry.description ?? '');
    const body = String(entry.body ?? '');
    const lead = leadOf(body);
    if (lead.length > 0 && lead === description) {
      add(entry.path, 'lead paragraph repeats the description verbatim');
    }
    for (const [kind, text] of [['title', title], ['description', description]]) {
      const dots = (text.match(/·/g) ?? []).length;
      if (dots > MAX_MIDDOTS_PER_HEADING) add(entry.path, `${kind} stacks ${dots} middle dots`);
    }
    for (const phrase of BANNED_CLICHES) {
      if (`${title} ${description} ${body}`.includes(phrase)) add(entry.path, `banned cliche "${phrase}"`);
    }
  }
}

/**
 * Reusable four-locale human-voice audit over a source tree.
 * Returns [{locale, scope, message}]; an empty array means a clean pass.
 * Covers en/zh/ru/ja pages plus site.json and ui.json so the Curator can
 * enable the full four-language gate once the three de-AI lanes merge.
 */
export function auditAllLocales(rootDir) {
  const issues = [];
  for (const [locale, rel] of Object.entries(pageFiles)) {
    auditLocaleContent(locale, readJson(rel, rootDir), issues);
  }
  const siteData = readJson('content/site.json', rootDir);
  const siteBlob = JSON.stringify(siteData);
  for (const phrase of BANNED_CLICHES) {
    if (siteBlob.includes(phrase)) {
      issues.push({locale: '-', scope: 'content/site.json', message: `banned cliche "${phrase}"`});
    }
  }
  const uiData = readJson('content/ui.json', rootDir);
  for (const [locale, dict] of Object.entries(uiData)) {
    if (!dict || typeof dict !== 'object') continue;
    const valuesBlob = JSON.stringify(Object.values(dict));
    for (const phrase of BANNED_CLICHES) {
      if (valuesBlob.includes(phrase)) {
        issues.push({locale, scope: 'content/ui.json', message: `banned cliche "${phrase}" in display value`});
      }
    }
  }
  return issues;
}

test('all four locales, site.json, and ui.json display values pass the human-voice audit', () => {
  const issues = auditAllLocales(root);
  assert.deepEqual(issues, [], `human-voice audit issues: ${JSON.stringify(issues)}`);
});

test('Russian and Japanese pages keep the English link and image order', () => {
  const en = readJson(pageFiles.en);
  for (const locale of ['ru', 'ja']) {
    const pages = readJson(pageFiles[locale]);
    assert.deepEqual(pages.map((p) => p.path), en.map((p) => p.path), `${locale} entry order`);
    for (let i = 0; i < en.length; i += 1) {
      const hrefs = (body) => [...String(body).matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
      const imgs = (body) => [...String(body).matchAll(/<img\s+src="([^"]+)"/g)].map((m) => m[1]);
      assert.deepEqual(hrefs(pages[i].body), hrefs(en[i].body), `${locale} ${pages[i].path} href order`);
      assert.deepEqual(imgs(pages[i].body), imgs(en[i].body), `${locale} ${pages[i].path} image order`);
    }
  }
});

test('Astrofall keeps one localized name per language', () => {
  const expected = {
    ru: {token: 'Звездопада', variants: ['Ночной обсерватори', 'Обсерватория Звездопад»']},
    ja: {token: '星墜ちの天文台', variants: ['夜の天文台', '星墜の天文台']},
  };
  for (const [locale, {token, variants}] of Object.entries(expected)) {
    const pages = readJson(pageFiles[locale]);
    const note = pages.find((p) => p.path === 'notes/astrofall-playtest');
    assert.ok(note.title.includes(token), `${locale} playtest title uses "${token}"`);
    const text = JSON.stringify(pages);
    for (const variant of variants) {
      assert.equal(text.includes(variant), false, `${locale} content still uses "${variant}"`);
    }
  }
});

test('Japanese copy has no stray ASCII spaces around stops or links', () => {
  const cjk = '\u3040-\u30ff\u3400-\u9fff';
  const pages = readJson(pageFiles.ja);
  for (const entry of pages) {
    const body = String(entry.body ?? '');
    assert.doesNotMatch(body, /[。！？] +/, `${entry.path} space after a full-width stop`);
    assert.doesNotMatch(body, new RegExp(`[${cjk}]</a> +(?![·→])`), `${entry.path} space after a link`);
    assert.doesNotMatch(body, new RegExp(`(?<![·→]) +<a\\b[^>]*>[${cjk}]`), `${entry.path} space before a link`);
    assert.doesNotMatch(body, new RegExp(`[${cjk}] +[${cjk}]`), `${entry.path} space between CJK characters`);
  }
});

test('both panel notes keep GMN_PANEL_CONTROLS=1', () => {
  for (const locale of ['ru', 'ja']) {
    const pages = readJson(pageFiles[locale]);
    const note = pages.find((p) => p.path === 'notes/pi-gmn-panel');
    assert.match(note.body, /GMN_PANEL_CONTROLS=1/);
  }
});

test('auditAllLocales flags seeded cliches, lead repetition and mid-dot pile-ups', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'human-voice-audit-'));
  fs.mkdirSync(path.join(dir, 'content'), {recursive: true});
  const pages = [{
    path: 'notes/sample',
    title: 'Title · with · dots',
    description: 'Repeated description',
    body: '<p class="lead">Repeated description</p><p>HELLO, WANDERER</p>',
  }];
  for (const rel of Object.values(pageFiles)) {
    fs.writeFileSync(path.join(dir, rel), JSON.stringify(pages), 'utf8');
  }
  fs.writeFileSync(path.join(dir, 'content/site.json'), JSON.stringify({intro: '一隅自留地'}), 'utf8');
  fs.writeFileSync(path.join(dir, 'content/ui.json'), JSON.stringify({zh: {'Built slowly. Kept simple.': 'Built slowly. Kept simple.'}}), 'utf8');
  const issues = auditAllLocales(dir);
  const messages = issues.map((i) => `${i.locale}/${i.scope}: ${i.message}`);
  assert.ok(messages.some((m) => m.includes('repeats the description')), 'lead duplication flagged');
  assert.ok(messages.some((m) => m.includes('middle dots')), 'mid-dot pile-up flagged');
  assert.ok(messages.some((m) => m.includes('HELLO, WANDERER')), 'page cliche flagged');
  assert.ok(messages.some((m) => m.includes('一隅自留地')), 'site.json cliche flagged');
  assert.ok(messages.some((m) => m.includes('Built slowly')), 'ui.json cliche flagged');
  fs.rmSync(dir, {recursive: true, force: true});
});
