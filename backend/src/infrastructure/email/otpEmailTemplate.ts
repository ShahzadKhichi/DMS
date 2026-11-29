export type EmailPurpose = 'registration' | 'password-reset';

export interface OtpEmailContent {
  subject: string;
  text: string;
  html: string;
}

export function createOtpEmailContent(code: string, purpose: EmailPurpose): OtpEmailContent {
  if (!/^\d{6}$/.test(code)) {
    throw new Error('OTP email code must contain six digits');
  }

  const registration = purpose === 'registration';
  const subject = registration
    ? 'Verify your SecureVault email'
    : 'Reset your SecureVault password';
  const heading = registration ? 'Verify your email address' : 'Reset your password';
  const instruction = registration
    ? 'Enter this secure code to finish creating your SecureVault account.'
    : 'Enter this secure code to continue resetting your SecureVault password.';
  const text = [
    'SecureVault',
    heading,
    '',
    instruction,
    '',
    code,
    '',
    'This code expires in 10 minutes.',
    'Never share this code with anyone, including SecureVault support.',
    'If you did not request this, you can ignore this email. No changes were made.',
  ].join('\n');

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${heading}</title>
  </head>
  <body style="margin:0;background:#f3f6f1;color:#24342a;font-family:Arial,Helvetica,sans-serif">
    <span style="display:none!important;visibility:hidden;opacity:0;height:0;width:0;overflow:hidden">
      ${instruction}
    </span>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f6f1;padding:32px 12px">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fff;border:1px solid #e1e9dc;border-radius:20px">
            <tr>
              <td style="padding:32px 36px 36px">
                <p style="margin:0 0 28px;color:#365b3d;font-size:15px;font-weight:700;letter-spacing:.04em">SecureVault</p>
                <h1 style="margin:0;color:#1c2a20;font-size:26px;line-height:1.25">${heading}</h1>
                <p style="margin:14px 0 24px;color:#5e6d61;font-size:15px;line-height:1.6">${instruction}</p>
                <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 22px;background:#f3f7ed;border:1px solid #dfe9d4;border-radius:14px">
                  <tr>
                    <td style="padding:18px 24px;color:#294a31;font-size:32px;font-weight:700;letter-spacing:10px;font-variant-numeric:tabular-nums">${code}</td>
                  </tr>
                </table>
                <p style="margin:0 0 10px;color:#5e6d61;font-size:14px;line-height:1.6"><strong>This code expires in 10 minutes.</strong></p>
                <p style="margin:0 0 24px;color:#5e6d61;font-size:14px;line-height:1.6">Never share this code with anyone, including SecureVault support.</p>
                <hr style="border:0;border-top:1px solid #edf0ea;margin:24px 0">
                <p style="margin:0;color:#78847a;font-size:12px;line-height:1.6">If you did not request this, you can ignore this email. No changes were made to your account.</p>
              </td>
            </tr>
          </table>
          <p style="margin:18px 0 0;color:#89948a;font-size:12px">Private document management, designed around your control.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, text, html };
}
