import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareMaFileBatch } from '../работа/steam/пакетный-импорт.js';

const entry = (accountName, sharedSecret, overrides = {}) => ({
  auth: { accountName, sharedSecret, password: 'stored-password', email: '' },
  passwordOverride: '', emailOverride: '', ...overrides,
});

test('multiple maFiles keep their own credentials and order', () => {
  let number = 0;
  const accounts = prepareMaFileBatch([
    entry('first', 'secret-1', { emailOverride: 'first@example.com' }),
    entry('second', 'secret-2', { passwordOverride: 'other-password', emailOverride: 'second@example.com' }),
  ], [], () => String(++number));
  assert.deepEqual(accounts.map((account) => [account.accountName, account.password, account.email, account.id]), [
    ['first', 'stored-password', 'first@example.com', '1'],
    ['second', 'other-password', 'second@example.com', '2'],
  ]);
});

test('duplicate secret in the selected batch prevents the entire import', () => {
  const existing = [{ accountName: 'saved', sharedSecret: 'saved-secret' }];
  assert.throws(() => prepareMaFileBatch([
    entry('first', 'same-secret'), entry('second', 'same-secret'),
  ], existing, () => 'id'), /уже добавлен/i);
  assert.equal(existing.length, 1);
});

test('encrypted maFile must be unlocked before importing the batch', () => {
  assert.throws(() => prepareMaFileBatch([entry('first', 'secret-1'), { auth: null }], [], () => 'id'), /расшифруйте/i);
});

test('imported account keeps or overrides its optional game', () => {
  const accounts = prepareMaFileBatch([
    entry('first', 'secret-1', { auth: { accountName: 'first', sharedSecret: 'secret-1', game: 'CS2' }, gameOverride: 'Dota 2' }),
    entry('second', 'secret-2', { auth: { accountName: 'second', sharedSecret: 'secret-2', game: 'Portal' } }),
    entry('third', 'secret-3', { auth: { accountName: 'third', sharedSecret: 'secret-3', game: 'Old' }, gameOverride: '' }),
  ], [], () => 'id');
  assert.deepEqual(accounts.map((account) => account.game), ['Dota 2', 'Portal', '']);
});
