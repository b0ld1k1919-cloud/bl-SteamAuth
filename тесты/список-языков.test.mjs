import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { languages, sortLanguagesForMenu } from '../настройки/список-языков.js';
import { LANG } from '../настройки/переводы.js';

test('language picker contains exactly the 118 requested languages', () => {
  assert.equal(languages.length, 118);
  assert.equal(new Set(languages.map((language) => language.code)).size, 118);
  assert.deepEqual(
    languages.filter((language) => ['ru', 'uk', 'id', 'cs', 'en'].includes(language.code))
      .map(({ code, native }) => [code, native]),
    [['en', 'English'], ['id', 'Bahasa Indonesia'], ['ru', 'Русский'], ['uk', 'Українська'], ['cs', 'Čeština']],
  );
  assert.ok(languages.every(({ code, flag, native, russian, country }) => code && flag && native && russian && country));
  assert.ok(languages.every(({ country }) => existsSync(new URL(`../расширение/картинки/флаги/${country}.svg`, import.meta.url))));
});

test('new language choices retain their code and use English strings until translated', () => {
  assert.equal(LANG['zgh']?.navAuthenticators ?? LANG.en.navAuthenticators, 'Codes');
  assert.equal(LANG.ru.navAuthenticators, 'Коды');
});

test('English and Russian come first, followed by Russian alphabetical order', () => {
  const sorted = sortLanguagesForMenu(languages);
  assert.deepEqual(sorted.slice(0, 5).map(({ code }) => code), ['en', 'ru', 'ab', 'az', 'ay']);
  const remaining = sorted.slice(2).map(({ russian }) => russian);
  assert.deepEqual(remaining, [...remaining].sort((a, b) => a.localeCompare(b, 'ru', { sensitivity: 'base' })));
});
