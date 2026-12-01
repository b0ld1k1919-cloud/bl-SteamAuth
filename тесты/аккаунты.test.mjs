import test from 'node:test';
import assert from 'node:assert/strict';
import { ensureAccountNumbers, addAccountNumber, isDuplicateAuthenticator, groupAuthenticatorsByGame } from '../работа/аккаунты/каталог.js';

test('older accounts receive stable numbers without changing existing numbers', () => {
  const vault = { authenticators: [
    { id: 'old-a', accountName: 'same' },
    { id: 'numbered', accountName: 'same', accountNumber: 7 },
    { id: 'old-b', accountName: 'other' },
  ] };

  assert.equal(ensureAccountNumbers(vault), true);
  assert.deepEqual(vault.authenticators.map((account) => account.accountNumber), [8, 7, 9]);
  assert.equal(vault.nextAccountNumber, 10);
  assert.equal(ensureAccountNumbers(vault), false);
});

test('a new number is not reused after an account leaves the list', () => {
  const vault = { authenticators: [], nextAccountNumber: 11 };
  const account = { id: 'new', accountName: 'demo' };

  addAccountNumber(vault, account);
  assert.equal(account.accountNumber, 11);
  assert.equal(vault.nextAccountNumber, 12);
});

test('same login is allowed when the authenticator secret differs', () => {
  const existing = [{ accountName: 'same', sharedSecret: 'secret-a' }];
  assert.equal(isDuplicateAuthenticator(existing, { accountName: 'same', sharedSecret: 'secret-b' }), false);
  assert.equal(isDuplicateAuthenticator(existing, { accountName: 'other', sharedSecret: 'secret-a' }), true);
});

test('codes are grouped by game while preserving account order', () => {
  const accounts = [
    { id: '1', game: 'Dota 2' },
    { id: '2', game: '' },
    { id: '3', game: 'Counter-Strike' },
    { id: '4', game: 'dota 2' },
    { id: '5' },
  ];
  const groups = groupAuthenticatorsByGame(accounts, 'en');
  assert.deepEqual(groups.map(({ game, items }) => [game, items.map(({ id }) => id)]), [
    ['Counter-Strike', ['3']],
    ['Dota 2', ['1', '4']],
    ['', ['2', '5']],
  ]);
});
