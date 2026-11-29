import { createOtpEmailContent } from '../../src/infrastructure/email/otpEmailTemplate';

describe('OTP email content', () => {
  it('creates a branded registration email with text and HTML alternatives', () => {
    const email = createOtpEmailContent('123456', 'registration');

    expect(email.subject).toBe('Verify your SecureVault email');
    expect(email.text).toContain('123456');
    expect(email.text).toContain('10 minutes');
    expect(email.html).toContain('SecureVault');
    expect(email.html).toContain('123456');
    expect(email.html).toContain('Never share this code');
  });

  it('uses password-reset wording and rejects malformed OTPs', () => {
    const email = createOtpEmailContent('654321', 'password-reset');

    expect(email.subject).toBe('Reset your SecureVault password');
    expect(email.text).toContain('continue resetting your SecureVault password');
    expect(() => createOtpEmailContent('12345', 'registration')).toThrow(
      'OTP email code must contain six digits',
    );
  });
});
