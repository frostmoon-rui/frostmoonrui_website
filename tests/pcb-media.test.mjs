import test from 'node:test';
import assert from 'node:assert/strict';
import {validateHtml} from '../shared/site-schema.js';

test('board images only load local diagrams with passive attributes', () => {
  validateHtml('<figure><img src="/assets/ip2369/3D_iso.png" alt="PCB"></figure>');
  for (const attr of ['src="//example.org/a.png"', 'src="/assets/ip2369/../a.svg"',
                      'onerror="alert(1)"', 'srcset="https://example.org/a.png"']) {
    assert.throws(() => validateHtml('<img '+attr+'>'));
  }
});
