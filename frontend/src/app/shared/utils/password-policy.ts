/**
 * Password rules shown while typing a new password. They mirror the API's
 * PasswordPolicy (Ihi.Cbt.Application.Auth), which has the final say. Labels
 * are the English UI texts and translation keys.
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export interface PasswordRule {
  label: string;
  passes: (password: string, loginId: string) => boolean;
}

export const PASSWORD_RULES: readonly PasswordRule[] = [
  {
    label: 'Use 8 to 128 characters.',
    passes: (password) => password.length >= PASSWORD_MIN_LENGTH && password.length <= PASSWORD_MAX_LENGTH,
  },
  {
    label: 'Include at least one letter and one number.',
    passes: (password) => /\p{L}/u.test(password) && /\p{Nd}/u.test(password),
  },
  {
    label: 'Do not include your user ID.',
    passes: (password, loginId) => {
      // "haruto.tanaka@engineer" -> "haruto.tanaka"; unknown on the reset page, where it always passes.
      const name = loginId.split('@')[0].toLowerCase();
      return name.length < 3 || !password.toLowerCase().includes(name);
    },
  },
];

/** True when `password` meets every rule. */
export function meetsPasswordPolicy(password: string, loginId = ''): boolean {
  return PASSWORD_RULES.every((rule) => rule.passes(password, loginId));
}
