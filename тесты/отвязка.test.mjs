import test from 'node:test';
import assert from 'node:assert/strict';
import { beginRemovalSession, finishRemovalSession, removeSavedAuthenticator } from '../работа/steam/отвязка.js';

const account = {
  accountName: 'demo', steamId: '76561198000000000',
  revocationCode: 'R12345', sharedSecret: 'secret',
};

test('login challenge belongs to the selected Steam account', async () => {
  const services = {
    getRsaKey: async () => ({ publickey_mod: 'mod', publickey_exp: 'exp', timestamp: '123' }),
    rsaEncrypt: () => 'encrypted',
    beginAuthSession: async () => ({
      steamid: '76561198000000001', client_id: 'client', request_id: 'request',
      allowed_confirmations: [],
    }),
  };

  await assert.rejects(beginRemovalSession(account, 'password', services), /другой Steam-аккаунт/i);
});

test('legacy account without SteamID is still checked against the login name', async () => {
  const services = {
    getRsaKey: async () => ({ publickey_mod: 'mod', publickey_exp: 'exp', timestamp: '123' }),
    rsaEncrypt: () => 'encrypted',
    beginAuthSession: async () => ({ steamid: '76561198000000001', account_name: 'other', client_id: 'client', request_id: 'request' }),
  };
  await assert.rejects(beginRemovalSession({ ...account, steamId: '' }, 'password', services), /другой Steam-аккаунт/i);
});

test('removal sends the recovery code only after authenticated guard challenge', async () => {
  const calls = [];
  const loginServices = {
    getRsaKey: async () => ({ publickey_mod: 'mod', publickey_exp: 'exp', timestamp: '123' }),
    rsaEncrypt: () => 'encrypted',
    beginAuthSession: async () => ({
      steamid: account.steamId, client_id: 'client', request_id: 'request',
      allowed_confirmations: [{ confirmation_type: 3 }],
    }),
  };
  const context = await beginRemovalSession(account, 'password', loginServices);
  const removeServices = {
    submitGuardCode: async (...args) => calls.push(['guard', ...args]),
    pollForToken: async () => ({ access_token: 'token' }),
    removeAuthenticator: async (...args) => { calls.push(['remove', ...args]); return { success: true }; },
  };

  await assert.rejects(finishRemovalSession(context, '', removeServices), /код подтверждения/i);
  assert.deepEqual(calls, []);
  await finishRemovalSession(context, 'abcde', removeServices);
  assert.deepEqual(calls, [
    ['guard', 'client', account.steamId, 'abcde', 3],
    ['remove', 'token', account.steamId, 'R12345'],
  ]);
});

test('Steam API failure leaves local deletion to the caller', async () => {
  const context = { steamId: account.steamId, clientId: 'client', requestId: 'request', revocationCode: 'R12345', guardType: null };
  const services = {
    submitGuardCode: async () => { throw new Error('not expected'); },
    pollForToken: async () => ({ access_token: 'token' }),
    removeAuthenticator: async () => { throw new Error('Steam rejected removal'); },
  };
  await assert.rejects(finishRemovalSession(context, '', services), /Steam rejected removal/);
});

test('saved mobile session and recovery code remove authenticator without manual credentials', async () => {
  const calls = [];
  const saved = { ...account, maFileData: { Session: { AccessToken: 'saved-token' } } };
  await removeSavedAuthenticator(saved, {
    resolveMobileAccessToken: async (auth) => { calls.push(['session', auth]); return 'saved-token'; },
    removeAuthenticator: async (...args) => { calls.push(['remove', ...args]); return { success: true }; },
  });
  assert.deepEqual(calls, [
    ['session', saved],
    ['remove', 'saved-token', account.steamId, account.revocationCode],
  ]);
});

test('missing recovery code stops removal before any Steam request', async () => {
  let called = false;
  await assert.rejects(removeSavedAuthenticator({ ...account, revocationCode: '' }, {
    resolveMobileAccessToken: async () => { called = true; },
    removeAuthenticator: async () => { called = true; },
  }), /кода восстановления/i);
  assert.equal(called, false);
});
