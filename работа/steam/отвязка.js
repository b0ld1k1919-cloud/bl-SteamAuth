export async function removeSavedAuthenticator(authenticator, services, onUpdate = async () => {}) {
  const steamId = String(authenticator?.steamId || "");
  const revocationCode = String(authenticator?.revocationCode || "").trim().toUpperCase();
  if (!steamId) throw new Error("У аккаунта нет SteamID в maFile.");
  if (!revocationCode) throw new Error("В maFile нет кода восстановления.");
  const token = await services.resolveMobileAccessToken(authenticator, {}, onUpdate);
  return services.removeAuthenticator(token, steamId, revocationCode);
}

export async function beginRemovalSession(authenticator, password, services) {
  const accountName = authenticator?.accountName?.trim();
  if (!accountName || !password) throw new Error("Укажите логин и пароль Steam.");
  const revocationCode = authenticator.revocationCode?.trim().toUpperCase();
  if (!revocationCode) throw new Error("Для отвязки нужен код восстановления.");

  const rsaKey = await services.getRsaKey(accountName);
  const encryptedPassword = services.rsaEncrypt(
    rsaKey.publickey_mod,
    rsaKey.publickey_exp,
    password,
  );
  const session = await services.beginAuthSession(
    accountName,
    encryptedPassword,
    rsaKey.timestamp,
  );
  const steamId = String(session.steamid || "");
  if (!steamId || !session.client_id || !session.request_id) {
    throw new Error("Steam не подтвердил вход в аккаунт.");
  }
  if (authenticator.steamId && String(authenticator.steamId) !== steamId) {
    throw new Error("Вход выполнен в другой Steam-аккаунт. Отвязка отменена.");
  }
  if (session.account_name && session.account_name.toLowerCase() !== accountName.toLowerCase()) {
    throw new Error("Вход выполнен в другой Steam-аккаунт. Отвязка отменена.");
  }
  const confirmations = session.allowed_confirmations || [];
  const guard = confirmations.find((item) => item.confirmation_type === 3)
    || confirmations.find((item) => item.confirmation_type === 2);

  return {
    steamId,
    clientId: session.client_id,
    requestId: session.request_id,
    revocationCode,
    guardType: guard?.confirmation_type ?? null,
    guardMessage: guard?.associated_message || "",
  };
}

export async function finishRemovalSession(context, guardCode, services) {
  if (context.guardType !== null) {
    const code = guardCode?.trim();
    if (!code) throw new Error("Введите код подтверждения Steam.");
    await services.submitGuardCode(
      context.clientId,
      context.steamId,
      code,
      context.guardType,
    );
  }
  const token = await services.pollForToken(context.clientId, context.requestId);
  if (!token?.access_token) throw new Error("Steam не выдал токен входа.");
  return services.removeAuthenticator(
    token.access_token,
    context.steamId,
    context.revocationCode,
  );
}
