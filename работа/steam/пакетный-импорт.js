import { isDuplicateAuthenticator } from "../аккаунты/каталог.js";

export function prepareMaFileBatch(entries, existing, makeId) {
  if (!entries.length) throw new Error("Сначала выберите maFile.");
  const prepared = [];
  for (const entry of entries) {
    if (!entry.auth) throw new Error("Сначала расшифруйте выбранные maFile.");
    const account = {
      ...entry.auth,
      password: entry.passwordOverride || entry.auth.password,
      email: entry.emailOverride.trim(),
      game: String(entry.gameOverride ?? entry.auth.game ?? "").trim(),
      id: makeId(),
    };
    if (isDuplicateAuthenticator([...existing, ...prepared], account))
      throw new Error(`Аутентификатор ${account.accountName} уже добавлен.`);
    prepared.push(account);
  }
  return prepared;
}
