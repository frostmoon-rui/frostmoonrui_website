import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const locales = ['en', 'zh', 'ru', 'ja'];
const expectedLangPrefix = {en: 'en', zh: 'zh', ru: 'ru', ja: 'ja'};

function walk(directory) {
  const results = [];
  for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) results.push(...walk(full));
    else results.push(full);
  }
  return results;
}

function normalizeSectionHrefs(html, tagName, locale) {
  const match = html.match(new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i'));
  if (!match) return [];
  let scope = match[1];
  if (tagName === 'main') {
    scope = scope.replace(/<section class="notebook-related">[\s\S]*?<\/section>/gi, '');
  }
  const localePrefix = new RegExp(`^\\/${locale}(?=\\/|$)`);
  return [...scope.matchAll(/\bhref="([^"]+)"/g)].map(([, href]) => href.replace(localePrefix, '/{locale}'));
}

function resolveLocalPath(filePath, rawUri) {
  const clean = rawUri.split('#')[0].split('?')[0];
  if (!clean) return null;
  if (/^(?:https?:|mailto:|tel:|data:|javascript:|blob:)/i.test(clean) || clean.startsWith('//')) {
    return null;
  }
  if (clean.startsWith('/')) {
    return path.join(dist, clean);
  }
  return path.resolve(path.dirname(filePath), clean);
}

test('built dist contains complete 4-language HTML mirrors with symmetric hrefs and zero broken local links', () => {
  const allFiles = walk(dist);
  const htmlFiles = allFiles.filter(file => file.endsWith('.html'));
  assert.ok(htmlFiles.length >= 400, `Expected at least 400 built HTML pages, found ${htmlFiles.length}`);

  const byLocale = Object.fromEntries(
    locales.map(code => [
      code,
      htmlFiles
        .map(file => path.relative(dist, file).replace(/\\/g, '/'))
        .filter(rel => rel.startsWith(`${code}/`))
        .map(rel => rel.slice(code.length + 1))
        .sort(),
    ]),
  );

  for (const code of locales.slice(1)) {
    assert.deepEqual(byLocale[code], byLocale.en, `Locale ${code} page list differs from en`);
  }

  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, 'utf8');
    const rel = path.relative(root, file).replace(/\\/g, '/');
    for (const [, rawUri] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      const target = resolveLocalPath(file, rawUri);
      if (!target) continue;
      assert.ok(fs.existsSync(target), `${rel}: broken local link/asset ${rawUri}`);
      if (fs.statSync(target).isDirectory()) {
        assert.ok(fs.existsSync(path.join(target, 'index.html')), `${rel}: missing index.html for ${rawUri}`);
      }
    }
  }

  for (const rel of byLocale.en) {
    const enHtml = fs.readFileSync(path.join(dist, 'en', rel), 'utf8');
    const enMain = normalizeSectionHrefs(enHtml, 'main', 'en');
    const enHeader = normalizeSectionHrefs(enHtml, 'header', 'en');
    const enFooter = normalizeSectionHrefs(enHtml, 'footer', 'en');
    // Category index pages sort same-date items alphabetically by localized title,
    // so assert exact multiset symmetry there and strict ordered symmetry elsewhere.
    const isLocaleSortedIndex = rel === 'notes/index.html' || rel.startsWith('notes/category/');
    for (const code of locales.slice(1)) {
      const locHtml = fs.readFileSync(path.join(dist, code, rel), 'utf8');
      const locMain = normalizeSectionHrefs(locHtml, 'main', code);
      if (isLocaleSortedIndex) {
        assert.deepEqual([...locMain].sort(), [...enMain].sort(), `main href set mismatch: ${code}/${rel}`);
      } else {
        assert.deepEqual(locMain, enMain, `main href mismatch: ${code}/${rel}`);
      }
      assert.deepEqual(normalizeSectionHrefs(locHtml, 'header', code), enHeader, `header href mismatch: ${code}/${rel}`);
      assert.deepEqual(normalizeSectionHrefs(locHtml, 'footer', code), enFooter, `footer href mismatch: ${code}/${rel}`);
    }
  }
});

test('every built HTML page includes title, valid html lang, and img alt attributes', () => {
  const htmlFiles = walk(dist).filter(file => file.endsWith('.html'));
  assert.ok(htmlFiles.length >= 400);

  for (const file of htmlFiles) {
    const rel = path.relative(dist, file).replace(/\\/g, '/');
    const html = fs.readFileSync(file, 'utf8');

    const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
    assert.ok(titleMatch && titleMatch[1].trim().length > 0, `${rel}: missing or empty <title>`);

    const langMatch = html.match(/<html\b[^>]*\blang="([a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*)"/i);
    assert.ok(langMatch, `${rel}: missing <html lang>`);

    const topSegment = rel.split('/')[0];
    if (Object.hasOwn(expectedLangPrefix, topSegment)) {
      assert.ok(
        langMatch[1].toLowerCase().startsWith(expectedLangPrefix[topSegment]),
        `${rel}: unexpected lang="${langMatch[1]}"`,
      );
    }

    for (const imgMatch of html.matchAll(/<img\b([^>]*)>/gi)) {
      assert.match(imgMatch[1], /\balt=(?:"[^"]*"|'[^']*')/i, `${rel}: <img> missing alt attribute`);
    }

    for (const figMatch of html.matchAll(/<figure\b[^>]*>([\s\S]*?)<\/figure>/gi)) {
      for (const imgMatch of figMatch[1].matchAll(/<img\b([^>]*)>/gi)) {
        const altMatch = imgMatch[1].match(/\balt=(?:"([^"]*)"|'([^']*)')/i);
        assert.ok(altMatch && (altMatch[1] ?? altMatch[2]).trim().length > 0, `${rel}: <figure> <img> has empty alt`);
      }
    }
  }
});

test('public About pages across every language never reference ssh.frostmoonrui.com', () => {
  const aboutPages = ['about/index.html', ...locales.map(code => `${code}/about/index.html`)];
  for (const rel of aboutPages) {
    const full = path.join(dist, rel);
    assert.ok(fs.existsSync(full), `missing built About page: ${rel}`);
    const html = fs.readFileSync(full, 'utf8');
    assert.doesNotMatch(html, /ssh\.frostmoonrui\.com/i, `${rel}: unexpected public SSH hostname`);
  }
});

test('built dist contains zero RFC 1918 IPs, personal home paths, or secret fingerprints', () => {
  const textExt = /\.(?:html|js|mjs|css|json|xml|svg|txt)$/i;
  const rfc1918 = /\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})\b/;
  const userHomePath = /(?:[A-Za-z]:\\Users\\[^\s"'<>]+|\/home\/[A-Za-z0-9._-]+\/)/;
  const secretToken = /(?:AIza[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{20,}|github_pat_[0-9A-Za-z_]{20,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----)/;

  for (const file of walk(dist)) {
    if (!textExt.test(file) && path.basename(file) !== '_headers') continue;
    const rel = path.relative(dist, file).replace(/\\/g, '/');
    const content = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(content, rfc1918, `${rel}: matched RFC 1918 private IP`);
    assert.doesNotMatch(content, userHomePath, `${rel}: matched personal home directory path`);
    assert.doesNotMatch(content, secretToken, `${rel}: matched secret/key fingerprint`);
  }
});

test('dist-audit regression test file uses pure LF line endings', () => {
  const selfBytes = fs.readFileSync(fileURLToPath(import.meta.url));
  assert.equal(selfBytes.includes(0x0d), false, 'tests/dist-audit.test.mjs must use pure LF');
});
