import test from 'node:test';
import assert from 'node:assert/strict';
import { maFileSavePickerOptions, loadMaFileSaveHandle, rememberMaFileSaveHandle, startMaFileSaveOnClick } from '../работа/steam/место-сохранения-mafile.js';

test('both maFile downloads use the same picker and last saved folder', () => {
  const previous = { kind: 'file', name: 'first.maFile' };
  assert.deepEqual(maFileSavePickerOptions('second.maFile', previous), {
    id: 'bl-SteamAuth-mafile',
    suggestedName: 'second.maFile',
    startIn: previous,
  });
  assert.deepEqual(maFileSavePickerOptions('first.maFile', null), {
    id: 'bl-SteamAuth-mafile',
    suggestedName: 'first.maFile',
  });
});

test('last maFile handle survives a new database connection', async () => {
  const indexedDB = memoryIndexedDB();
  const handle = { kind: 'file', name: 'saved.maFile' };
  await rememberMaFileSaveHandle(indexedDB, handle);
  assert.deepEqual(await loadMaFileSaveHandle(indexedDB), handle);
});

test('confirmed maFile save opens the picker before the click handler returns', async () => {
  const calls = [];
  const pending = startMaFileSaveOnClick(() => {
    calls.push('picker opened');
    return Promise.resolve();
  });
  calls.push('click handler returned');
  await pending;
  assert.deepEqual(calls, ['picker opened', 'click handler returned']);
});

function memoryIndexedDB() {
  const records = new Map();
  return {
    open() {
      const request = {};
      queueMicrotask(() => {
        const db = {
          objectStoreNames: { contains: () => true },
          createObjectStore: () => {},
          transaction() {
            const transaction = { objectStore: () => ({
              get(key) {
                const operation = { result: records.get(key) };
                queueMicrotask(() => operation.onsuccess?.());
                return operation;
              },
              put(value, key) {
                records.set(key, value);
                queueMicrotask(() => transaction.oncomplete?.());
              },
            }) };
            return transaction;
          },
          close() {},
        };
        request.result = db;
        request.onsuccess?.();
      });
      return request;
    },
  };
}
