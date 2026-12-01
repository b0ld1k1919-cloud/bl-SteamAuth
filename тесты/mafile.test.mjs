import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMaFile, parseMaFileText, createAuthenticatorFromSteamResponse, withUpdatedMaFilePassword, withUpdatedMaFileEmail, withUpdatedMaFileGame } from '../работа/steam/mafile.js';

const shared = Buffer.alloc(20, 7).toString('base64');
const identity = Buffer.alloc(20, 9).toString('base64');

test('import and export retain password and every original maFile field', () => {
  const original = {
    account_name: 'demo', password: 'secret-pass', email: 'demo@example.com', shared_secret: shared,
    revocation_code: 'r12345', identity_secret: identity,
    device_id: 'android:test', SteamID: '76561198000000000',
    serial_number: 'serial-1', token_gid: 'token-1',
    Session: { SteamLogin: 'session-value' }, custom_field: { nested: true },
  };
  const parsed = parseMaFileText(JSON.stringify(original));
  const exported = buildMaFile(parsed);

  assert.equal(parsed.password, 'secret-pass');
  assert.equal(parsed.email, 'demo@example.com');
  assert.equal(exported.email, 'demo@example.com');
  assert.equal(exported.account_name, 'demo');
  assert.equal(exported.password, 'secret-pass');
  assert.equal(exported.shared_secret, shared);
  assert.equal(exported.revocation_code, 'R12345');
  assert.equal(exported.identity_secret, identity);
  assert.equal(exported.serial_number, 'serial-1');
  assert.equal(exported.token_gid, 'token-1');
  assert.deepEqual(exported.Session, { SteamLogin: 'session-value' });
  assert.deepEqual(exported.custom_field, { nested: true });
  assert.deepEqual(Object.keys(exported).slice(0, 6), [
    'account_name', 'password', 'shared_secret', 'revocation_code', 'email', 'identity_secret',
  ]);
});

test('new authenticator exports credentials first and Steam response fields after', () => {
  const exported = buildMaFile({
    accountName: 'new-account', password: 'new-password', email: 'new@example.com', sharedSecret: shared,
    revocationCode: 'R99999', identitySecret: identity,
    steamId: '76561198000000001', deviceId: 'android:new',
    maFileData: { serial_number: 'serial-new', token_gid: 'token-new' },
  });

  assert.deepEqual(Object.keys(exported).slice(0, 6), [
    'account_name', 'password', 'shared_secret', 'revocation_code', 'email', 'identity_secret',
  ]);
  assert.equal(exported.password, 'new-password');
  assert.equal(exported.email, 'new@example.com');
  assert.equal(exported.serial_number, 'serial-new');
  assert.equal(exported.token_gid, 'token-new');
  assert.equal(exported.Session, null);
});

test('completed Steam setup retains its login password and response data', () => {
  const auth = createAuthenticatorFromSteamResponse(
    { accountName: 'demo', password: 'login-pass', email: 'demo@example.com', steamId: '76561198000000000', deviceId: 'android:test' },
    { shared_secret: shared, identity_secret: identity, revocation_code: 'r12345', serial_number: 'serial-2' },
    'local-id',
  );

  assert.equal(auth.password, 'login-pass');
  assert.equal(auth.email, 'demo@example.com');
  assert.equal(buildMaFile(auth).email, 'demo@example.com');
  assert.equal(auth.revocationCode, 'R12345');
  assert.equal(buildMaFile(auth).serial_number, 'serial-2');
});

test('completed Steam setup stores its mobile session for one-click actions', () => {
  const auth = createAuthenticatorFromSteamResponse(
    { accountName: 'demo', password: 'login-pass', steamId: '76561198000000000', deviceId: 'android:test', accessToken: 'mobile-access', refreshToken: 'mobile-refresh' },
    { shared_secret: shared, identity_secret: identity, revocation_code: 'r12345' },
    'local-id',
  );
  assert.deepEqual(buildMaFile(auth).Session, { AccessToken: 'mobile-access', RefreshToken: 'mobile-refresh' });
});

test('legacy maFile without password stays importable and defaults to enrolled', () => {
  const parsed = parseMaFileText(JSON.stringify({ account_name: 'legacy', shared_secret: shared }));
  const exported = buildMaFile(parsed);

  assert.equal(exported.password, '');
  assert.equal(exported.fully_enrolled, true);
  assert.equal(exported.Session, null);
});

test('changing saved password updates only local maFile credentials', () => {
  const original = parseMaFileText(JSON.stringify({
    account_name: 'demo', Password: 'old-password', shared_secret: shared,
    identity_secret: identity, revocation_code: 'R12345',
    Session: { RefreshToken: 'session-token' }, serial_number: 'serial-1',
  }));
  const updated = withUpdatedMaFilePassword(original, 'new password');
  const exported = buildMaFile(updated);

  assert.equal(original.password, 'old-password');
  assert.equal(updated.password, 'new password');
  assert.equal(exported.password, 'new password');
  assert.equal(updated.maFileData.Password, undefined);
  assert.deepEqual(exported.Session, { RefreshToken: 'session-token' });
  assert.equal(exported.shared_secret, shared);
  assert.equal(exported.identity_secret, identity);
  assert.equal(exported.revocation_code, 'R12345');
  assert.equal(exported.serial_number, 'serial-1');
});

test('empty password cannot erase saved maFile password', () => {
  const account = { password: 'old-password', maFileData: { password: 'old-password' } };
  assert.throws(() => withUpdatedMaFilePassword(account, '   '), /Введите новый пароль/i);
  assert.equal(account.password, 'old-password');
});

test('adding email to an existing account preserves its session and secrets', () => {
  const original = parseMaFileText(JSON.stringify({
    account_name: 'demo', shared_secret: shared, identity_secret: identity,
    Session: { AccessToken: 'access', RefreshToken: 'refresh' },
  }));
  const updated = withUpdatedMaFileEmail(original, '  demo@example.com  ');
  const exported = buildMaFile(updated);
  assert.equal(original.email, '');
  assert.equal(exported.email, 'demo@example.com');
  assert.deepEqual(exported.Session, original.maFileData.Session);
  assert.equal(exported.shared_secret, shared);
  assert.equal(exported.identity_secret, identity);
});

test('optional game survives Steam setup and maFile export and import', () => {
  const auth = createAuthenticatorFromSteamResponse(
    { accountName: 'demo', password: 'login-pass', email: 'demo@example.com', game: 'Dota 2', steamId: '76561198000000000' },
    { shared_secret: shared, identity_secret: identity, revocation_code: 'r12345' },
    'local-id',
  );
  assert.equal(auth.game, 'Dota 2');
  const exported = buildMaFile(auth);
  assert.equal(exported.game, 'Dota 2');
  assert.equal(parseMaFileText(JSON.stringify(exported)).game, 'Dota 2');
});

test('changing game affects only game and keeps session and secrets', () => {
  const original = parseMaFileText(JSON.stringify({
    account_name: 'demo', Game: 'Old game', shared_secret: shared,
    identity_secret: identity, Session: { RefreshToken: 'refresh' },
  }));
  const updated = withUpdatedMaFileGame(original, '  New game  ');
  const exported = buildMaFile(updated);
  assert.equal(original.game, 'Old game');
  assert.equal(exported.game, 'New game');
  assert.equal(exported.Game, undefined);
  assert.deepEqual(exported.Session, original.maFileData.Session);
  assert.equal(exported.shared_secret, shared);
  assert.equal(buildMaFile(withUpdatedMaFileGame(updated, '')).game, '');
});
