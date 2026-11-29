const WEAK_PASSWORDS = new Set([
  'password1234!',
  'Password123!',
  'Password1234!',
  'Admin123456!',
  'Qwerty123456!',
  '123456789012!',
]);

export function isPasswordStrong(password: string): boolean {
  if (!password || password.length < 12) {
    return false;
  }

  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);

  if (!hasUpper || !hasLower || !hasNumber || !hasSymbol) {
    return false;
  }

  if (WEAK_PASSWORDS.has(password.trim())) {
    return false;
  }

  return true;
}
