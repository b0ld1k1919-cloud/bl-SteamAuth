export function rememberSetupDraft(values) {
  return {
    login: String(values.login ?? ''),
    password: String(values.password ?? ''),
    email: String(values.email ?? ''),
    game: String(values.game ?? ''),
  };
}

export function restoreSetupDraft(previous, current) {
  return previous ? { ...previous } : { ...current };
}
