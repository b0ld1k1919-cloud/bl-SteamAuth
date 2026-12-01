import { tr } from "../../настройки/переводы.js";
import { isDuplicateAuthenticator } from "../аккаунты/каталог.js";

export function prepareMaFileBatch(entries, existing, makeId) {
  if (!entries.length) throw new Error(tr("errSelectMaFile"));
  const prepared = [];
  for (const entry of entries) {
    if (!entry.auth) throw new Error(tr("errDecryptFirst"));
    const account = {
      ...entry.auth,
      password: entry.passwordOverride || entry.auth.password,
      email: entry.emailOverride.trim(),
      game: String(entry.gameOverride ?? entry.auth.game ?? "").trim(),
      id: makeId(),
    };
    if (isDuplicateAuthenticator([...existing, ...prepared], account))
      throw new Error(tr("errAlreadyAdded", { name: account.accountName }));
    prepared.push(account);
  }
  return prepared;
}
