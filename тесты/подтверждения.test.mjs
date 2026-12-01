import test from 'node:test';
import assert from 'node:assert/strict';
import { getConfirmations, sendConfirmationAction, resolveMobileAccessToken } from '../работа/steam/steam-запросы.js';

const steamId = '76561198000000000';
const account = { steamId, accountName: 'demo', identitySecret: 'c2VjcmV0', deviceId: 'android:test-device' };
const token = (aud, exp = Math.floor(Date.now() / 1000) + 3600) =>
  `e30.${Buffer.from(JSON.stringify({ sub: steamId, aud, exp })).toString('base64url')}.signature`;

async function withNetwork(response, run) {
  const oldChrome = globalThis.chrome;
  const oldFetch = globalThis.fetch;
  const calls = { rules: [], requests: [], removed: [] };
  globalThis.chrome = {
    runtime: { id: 'extension-id' },
    declarativeNetRequest: {
      updateSessionRules: async ({ addRules = [], removeRuleIds = [] }) => {
        calls.rules.push(...addRules);
        calls.removed.push(...removeRuleIds);
      },
    },
  };
  globalThis.fetch = async (url, options = {}) => {
    calls.requests.push({ url: new URL(url), options });
    return { ok: true, json: async () => response };
  };
  try { return await run(calls); }
  finally { globalThis.chrome = oldChrome; globalThis.fetch = oldFetch; }
}

test('confirmation list uses a temporary account cookie rule, never browser cookies', async () => {
  await withNetwork({ success: true, conf: [{ id: '42', nonce: 'abc' }] }, async (calls) => {
    const list = await getConfirmations(account, token(['mobile']));
    assert.equal(list[0].id, '42');
    const rule = calls.rules[0];
    assert.equal(rule.condition.requestDomains[0], 'steamcommunity.com');
    assert.equal(rule.condition.initiatorDomains[0], 'extension-id');
    assert.match(rule.action.requestHeaders[0].value, /^steamLoginSecure=76561198000000000%7C%7C/);
    const request = calls.requests.at(-1);
    assert.equal(request.url.pathname, '/mobileconf/getlist');
    assert.equal(request.url.searchParams.get('a'), steamId);
    assert.equal(request.url.searchParams.get('p'), account.deviceId);
    assert.match(request.url.searchParams.get('k'), /^[A-Za-z0-9+/]+=*$/);
    assert.equal(request.options.credentials, 'omit');
    assert.ok(request.url.search.includes('bl-SteamAuth_request='));
    assert.deepEqual(calls.removed, [rule.id]);
  });
});

test('confirmation action sends only the selected item and removes cookie rule', async () => {
  await withNetwork({ success: true }, async (calls) => {
    await sendConfirmationAction(account, token(['mobile']), '42', 'abc', 'allow');
    const request = calls.requests.at(-1);
    assert.equal(request.url.pathname, '/mobileconf/ajaxop');
    assert.equal(request.url.searchParams.get('op'), 'allow');
    assert.equal(request.url.searchParams.get('cid'), '42');
    assert.equal(request.url.searchParams.get('ck'), 'abc');
    assert.notEqual(request.options.method, 'POST');
    assert.deepEqual(calls.removed, [calls.rules[0].id]);
  });
});

test('fresh mobile token in maFile is used without another login', async () => {
  const saved = { ...account, maFileData: { Session: { AccessToken: token(['mobile']) } } };
  const services = { getRsaKey: () => { throw new Error('must not log in'); } };
  assert.equal(await resolveMobileAccessToken(saved, services), saved.maFileData.Session.AccessToken);
});

test('mobile refresh token renews access without entering a password', async () => {
  const saved = { ...account, maFileData: { Session: { RefreshToken: token(['mobile', 'derive']) } } };
  const services = { generateAccessTokenForApp: async () => token(['mobile']) };
  assert.equal(await resolveMobileAccessToken(saved, services), saved.maFileData.Session.AccessToken);
});

test('stored password and Steam Guard secret log in automatically when no session exists', async () => {
  const saved = { ...account, password: 'password', sharedSecret: 'c2VjcmV0', maFileData: {} };
  let submitted = false;
  const services = {
    getRsaKey: async () => ({ publickey_mod: 'mod', publickey_exp: 'exp', timestamp: '123' }),
    rsaEncrypt: () => 'encrypted',
    beginAuthSession: async () => ({ steamid: steamId, client_id: 'client', request_id: 'request', allowed_confirmations: [{ confirmation_type: 3 }] }),
    getServerTime: async () => String(Math.floor(Date.now() / 1000)),
    generateSteamCode: async () => 'ABCDE',
    submitGuardCode: async (_client, _steamId, code, type) => { submitted = code === 'ABCDE' && type === 3; },
    pollForToken: async () => ({ access_token: token(['mobile']), refresh_token: token(['mobile', 'derive']) }),
  };
  const access = await resolveMobileAccessToken(saved, services);
  assert.equal(access, saved.maFileData.Session.AccessToken);
  assert.equal(saved.maFileData.Session.RefreshToken, token(['mobile', 'derive']));
  assert.equal(submitted, true);
});

test('wrong account token is rejected before confirmation request', async () => {
  const otherToken = `e30.${Buffer.from(JSON.stringify({ sub: '76561198000000001', aud: ['mobile'], exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.signature`;
  await withNetwork({ success: true, conf: [] }, async (calls) => {
    await assert.rejects(getConfirmations(account, otherToken), /другому Steam-аккаунту/i);
    assert.equal(calls.rules.length, 0);
    assert.equal(calls.requests.length, 0);
  });
});

test('expired server session is identified for automatic refresh', async () => {
  await withNetwork({ success: false, needauth: true }, async () => {
    await assert.rejects(getConfirmations(account, token(['mobile'])), (error) => error.code === 'STEAM_SESSION_EXPIRED');
  });
});
