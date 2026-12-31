import assert from 'node:assert/strict';
import test from 'node:test';
import { handle, ObservatoryRoom } from '../src/worker.js';
import { createSession, handleStudio, sameToken } from '../src/studio.js';
import { handleCommunity } from '../src/community.js';
import { communityUrl, validateApplication } from '../shared/community-schema.js';
import { languagePreference } from '../src/language-hint.js';

const origin = 'https://frostmoonrui.com';

function assetEnv(extra = {}) {
  return {
    ASSETS: {
      async fetch(req) {
        return new Response(`<html><head><title>${new URL(req.url).pathname}</title></head><body>ok</body></html>`, {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      },
    },
    ...extra,
  };
}

test('URL-encoded and double-slash routes never bypass private noindex/no-store/CSP headers or __studio block', async () => {
  const env = assetEnv();

  // Encoded __studio path traversal / multi-encoding must always fail closed with 404
  for (const probe of ['/%5f%5fstudio/site.json', '/%255f%255fstudio/site.json', '//__studio/food.json']) {
    const resp = await handle(new Request(origin + probe), env);
    assert.equal(resp.status, 404, probe);
    assert.match(resp.headers.get('X-Robots-Tag') || '', /noindex/);
  }

  // Control characters, null bytes, and backslashes in URL path must fail with 400
  for (const bad of ['/%00index.html', '/notes/%5csecret', '/zh/%1fabout/']) {
    const resp = await handle(new Request(origin + bad), env);
    assert.equal(resp.status, 400, bad);
  }

  // Encoded /studio/ and //studio/ must still receive private no-store, noindex, no-referrer, and Studio CSP
  for (const studioProbe of ['/%73tudio/', '/en/%73tudio/index.html', '//zh//studio/']) {
    const resp = await handle(new Request(origin + studioProbe), env);
    assert.equal(resp.status, 200, studioProbe);
    assert.equal(resp.headers.get('Cache-Control'), 'private, no-store', studioProbe);
    assert.equal(resp.headers.get('X-Robots-Tag'), 'noindex, nofollow', studioProbe);
    assert.equal(resp.headers.get('Referrer-Policy'), 'no-referrer', studioProbe);
    assert.match(resp.headers.get('Content-Security-Policy') || '', /frame-ancestors 'none'/, studioProbe);
  }

  // Encoded /about-secret/ must still receive full noindex/noarchive/nosnippet/no-store headers
  for (const secretProbe of ['/about-%73ecret/', '/ru/about-%73ecret/index.html', '//about-secret//']) {
    const resp = await handle(new Request(origin + secretProbe), env);
    assert.equal(resp.status, 200, secretProbe);
    assert.equal(resp.headers.get('Cache-Control'), 'private, no-store', secretProbe);
    assert.match(resp.headers.get('X-Robots-Tag') || '', /noarchive/, secretProbe);
    assert.equal(resp.headers.get('Referrer-Policy'), 'no-referrer', secretProbe);
  }

  // Encoded API / Amap / WebSocket paths are rejected with 400 instead of falling through to static assets
  for (const apiProbe of ['/%61pi/studio/session', '/_%41MapService/v3/place/text', '/play/astrofall/co-op/%73ocket/relay/abc']) {
    const resp = await handle(new Request(origin + apiProbe), env);
    assert.equal(resp.status, 400, apiProbe);
  }
});

test('Amap proxy rejects split Origin/Referer mismatch and malformed Referer headers', async () => {
  let upstreamCalled = false;
  const fetcher = async () => {
    upstreamCalled = true;
    return Response.json({ status: '1' });
  };
  const env = assetEnv({ AMAP_JS_KEY: 'fixture-key', AMAP_SECURITY_CODE: 'fixture-sec' });

  // Valid Origin combined with cross-origin or malformed Referer must be rejected with 403
  for (const badHeaders of [
    { Origin: origin, Referer: 'https://attacker.example/map' },
    { Origin: origin, Referer: 'not-a-valid-url' },
    { Origin: 'https://attacker.example', Referer: origin + '/zh/food-map/' },
    {},
  ]) {
    const resp = await handle(new Request(origin + '/_AMapService/v3/place/text', { headers: badHeaders }), env, fetcher);
    assert.equal(resp.status, 403);
  }
  assert.equal(upstreamCalled, false);
});

test('ObservatoryRoom Durable Object blocks prototype room codes, rate-limit floods across windows, and non-plain frames', async context => {
  const upgrade = { Upgrade: 'websocket', Origin: origin };
  let limitKey = null;
  const env = {
    OBSERVATORY_ROOMS: {
      idFromName: name => name,
      get: () => ({ fetch: () => new Response('ok') }),
    },
    OBSERVATORY_JOIN_LIMIT: {
      async limit({ key }) {
        limitKey = key;
        return { success: true };
      },
    },
  };

  // Prototype room names and extra query params must fail with 400
  for (const badPath of [
    '/play/astrofall/co-op/socket/relay/constructor',
    '/play/astrofall/co-op/socket/relay/prototype',
    '/play/astrofall/co-op/socket/relay/valid-room?region=apac&smuggle=1',
  ]) {
    const resp = await handle(new Request(origin + badPath, { headers: upgrade }), env);
    assert.equal(resp.status, 400, badPath);
  }

  // Missing CF-Connecting-IP still enforces rate limit under 'anonymous'
  const okResp = await handle(
    new Request(origin + '/play/astrofall/co-op/socket/relay/valid-room', { headers: upgrade }),
    env
  );
  assert.equal(okResp.status, 200);
  assert.equal(limitKey, 'anonymous');

  // Rate limiter failure fails closed with 503
  const brokenLimiterEnv = {
    ...env,
    OBSERVATORY_JOIN_LIMIT: {
      async limit() {
        throw new Error('limiter down');
      },
    },
  };
  const errResp = await handle(
    new Request(origin + '/play/astrofall/co-op/socket/relay/valid-room', { headers: upgrade }),
    brokenLimiterEnv
  );
  assert.equal(errResp.status, 503);

  // Durable Object message flood permanently closes and locks out socket even across later 1-second windows
  let now = 10_000;
  context.mock.method(Date, 'now', () => now);
  const snapshots = [];
  let closedCode = null;
  const peer = {
    readyState: 1,
    deserializeAttachment: () => ({ id: 'peer-1', mode: 'relay' }),
    send: data => snapshots.push(JSON.parse(data)),
    close: code => {
      closedCode = code;
    },
  };
  let initPromise;
  const room = new ObservatoryRoom({
    getWebSockets: () => [peer],
    blockConcurrencyWhile(cb) {
      initPromise = cb();
    },
    storage: { async get() { return undefined; }, async put() {}, async delete() {} },
  });
  await initPromise;

  // Non-plain frames (arrays, prototype pollution) are ignored and oversized >256B frames close with 1009 without moving player
  await room.webSocketMessage(peer, '[1,2,3]');
  await room.webSocketMessage(peer, '{"__proto__":{"polluted":1},"axis":1}');
  await room.webSocketMessage(peer, JSON.stringify({ axis: 1, pad: 'x'.repeat(300) }));
  assert.equal(closedCode, 1009);
  assert.equal(({}).polluted, undefined);
  assert.equal(room.arena.snapshot().players[0].x, 42);

  // Blast 45 frames in one window -> closed with 1008 and removed from arena
  for (let i = 0; i < 45; i++) {
    await room.webSocketMessage(peer, '{"axis":1}');
  }
  assert.equal(closedCode, 1008);
  assert.equal(room.arena.size, 0);

  // Advance clock by 5 seconds: flooded socket must STILL be locked out
  now += 5000;
  await room.webSocketMessage(peer, '{"axis":1}');
  assert.equal(room.arena.size, 0);
});

test('Studio and Community reject Content-Encoding bombs, enforce constant-time CSRF, and block BiDi/RFC8375 inputs', async () => {
  assert.equal(sameToken('csrf-abc-123', 'csrf-abc-123'), true);
  assert.equal(sameToken('csrf-abc-123', 'csrf-abc-124'), false);
  assert.equal(sameToken('csrf-abc-123', 'short'), false);
  assert.equal(sameToken('', ''), false);

  const studioEnv = {
    ADMIN_PASSWORD: 'fixture-owner-password-12345',
    ADMIN_SESSION_SECRET: 'fixture-session-secret-with-32-plus-bytes',
    ADMIN_LOGIN_LIMIT: { limit: async () => ({ success: true }) },
    FRIEND_APPLY_LIMIT: { limit: async () => ({ success: true }) },
    WEBSITE_DB: {
      prepare() {
        throw new Error('DB must not be reached on compressed body');
      },
    },
  };
  const session = await createSession(studioEnv, origin);

  // Compressed login body must fail closed with 400
  const compressedLogin = await handleStudio(
    new Request(origin + '/api/studio/login', {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        'Content-Encoding': 'gzip',
      },
      body: '{"password":"fixture-owner-password-12345"}',
    }),
    studioEnv
  );
  assert.equal(compressedLogin.status, 400);

  // Logout without matching CSRF token must fail with 403
  const badLogout = await handleStudio(
    new Request(origin + '/api/studio/logout', {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        Cookie: '__Host-frostmoon_studio=' + session.token,
        'X-Studio-CSRF': 'wrong-csrf-value',
      },
      body: '{}',
    }),
    studioEnv
  );
  assert.equal(badLogout.status, 403);

  // Compressed friend-link application body must fail closed with 400 before touching D1
  const compressedApply = await handleCommunity(
    new Request(origin + '/api/community/apply', {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        'Content-Encoding': 'gzip',
      },
      body: '{"url":"https://public-site.org/","name":"Site","description":"Desc","consent":true}',
    }),
    studioEnv
  );
  assert.equal(compressedApply.status, 400);

  // RFC 8375 .arpa, .onion, .localdomain, and BiDi override characters must be rejected
  for (const badUrl of ['https://router.home.arpa/', 'https://service.onion/', 'https://box.localdomain/', 'https://.bad.org/']) {
    assert.throws(() => communityUrl(badUrl), badUrl);
  }
  for (const badText of ['Spoof\u202egnp.exe', 'Control\x7fName', 'C1\x85Char', 'Isolate\u2066Text']) {
    assert.throws(
      () =>
        validateApplication({
          url: 'https://public-site.org/',
          name: badText,
          description: 'Clean description',
          consent: true,
        }),
      badText
    );
  }

  // Oversized Accept-Language header bomb is bounded cleanly
  const hugeAccept = Array.from({ length: 2000 }, () => 'fr-FR;q=0.9').join(',') + ',ja;q=1.0';
  const pref = languagePreference(new Request(origin + '/', { headers: { 'Accept-Language': hugeAccept } }));
  assert.equal(pref, 'en');
});
