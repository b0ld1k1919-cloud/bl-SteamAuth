import test from 'node:test';
import assert from 'node:assert/strict';
import { rememberSetupDraft, restoreSetupDraft } from '../работа/аккаунты/черновик-входа.js';

test('previous Steam form values return after a new form is cleared', () => {
  const entry = {
    login: 'b0ld1k', password: 'changed-password',
    email: 'example@mail.com', game: 'Counter-Strike',
  };
  const previous = rememberSetupDraft(entry);
  const cleared = { login: '', password: '', email: '', game: '' };
  assert.deepEqual(restoreSetupDraft(previous, cleared), entry);
});

test('restoring without a previous entry keeps the new form empty', () => {
  const cleared = { login: '', password: '', email: '', game: '' };
  assert.deepEqual(restoreSetupDraft(null, cleared), cleared);
});
