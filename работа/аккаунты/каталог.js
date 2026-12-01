export function ensureAccountNumbers(vault) {
  const used = new Set();
  let next = Number.isSafeInteger(vault.nextAccountNumber) && vault.nextAccountNumber > 0
    ? vault.nextAccountNumber
    : 1;
  for (const account of vault.authenticators) {
    const number = account.accountNumber;
    if (Number.isSafeInteger(number) && number > 0) next = Math.max(next, number + 1);
  }

  let changed = false;
  for (const account of vault.authenticators) {
    const number = account.accountNumber;
    if (Number.isSafeInteger(number) && number > 0 && !used.has(number)) {
      used.add(number);
      continue;
    }
    while (used.has(next)) next++;
    account.accountNumber = next;
    used.add(next);
    next++;
    changed = true;
  }
  if (vault.nextAccountNumber !== next) {
    vault.nextAccountNumber = next;
    changed = true;
  }
  return changed;
}

export function addAccountNumber(vault, account) {
  ensureAccountNumbers(vault);
  account.accountNumber = vault.nextAccountNumber++;
  return account;
}

export function isDuplicateAuthenticator(existing, candidate) {
  return Boolean(candidate.sharedSecret) && existing.some(
    (account) => account.sharedSecret === candidate.sharedSecret,
  );
}

export function groupAuthenticatorsByGame(authenticators, locale = "en") {
  const groups = new Map();
  for (const auth of authenticators) {
    const game = String(auth.game || "").trim();
    const key = game.toLowerCase();
    if (!groups.has(key)) groups.set(key, { game, items: [] });
    groups.get(key).items.push(auth);
  }
  return [...groups.values()].sort((first, second) => {
    if (!first.game) return 1;
    if (!second.game) return -1;
    return first.game.localeCompare(second.game, locale, { sensitivity: "base" });
  });
}
