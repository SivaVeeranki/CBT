import { PASSWORD_RULES, meetsPasswordPolicy } from './password-policy';

describe('password policy', () => {
  it('accepts passwords that meet every rule', () => {
    expect(meetsPasswordPolicy('Engine2026')).toBe(true);
    expect(meetsPasswordPolicy('ファン2026abc')).toBe(true);
  });

  it('rejects short passwords and passwords without a letter or number', () => {
    expect(meetsPasswordPolicy('abc123')).toBe(false);
    expect(meetsPasswordPolicy('onlyletters')).toBe(false);
    expect(meetsPasswordPolicy('12345678')).toBe(false);
  });

  it('rejects the user ID inside the password when it is known', () => {
    const rule = PASSWORD_RULES[2];
    expect(rule.passes('Haruto.Tanaka99', 'haruto.tanaka@engineer')).toBe(false);
    expect(rule.passes('Haruto.Tanaka99', '')).toBe(true);
  });
});
