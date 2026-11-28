import nodemailer, { type Transporter } from 'nodemailer';
import { injectable } from 'tsyringe';
import { env } from '../../config';
import { logger } from '../../config/logger';
import { ServiceUnavailableError } from '../../shared/errors';

export type EmailPurpose = 'registration' | 'password-reset';

export interface IEmailService {
  sendOtp(to: string, code: string, purpose: EmailPurpose): Promise<void>;
}

@injectable()
export class SmtpEmailService implements IEmailService {
  private readonly transporter: Transporter | null;

  constructor() {
    this.transporter = env.MAIL_HOST && env.MAIL_USER && env.MAIL_PASS
      ? nodemailer.createTransport({
          host: env.MAIL_HOST,
          port: env.MAIL_PORT,
          secure: env.MAIL_PORT === 465,
          auth: { user: env.MAIL_USER, pass: env.MAIL_PASS },
        })
      : null;
  }

  async sendOtp(to: string, code: string, purpose: EmailPurpose): Promise<void> {
    if (!this.transporter || !env.MAIL_USER) {
      throw new ServiceUnavailableError('Email delivery is not configured');
    }

    const registration = purpose === 'registration';
    const subject = registration ? 'Verify your SecureVault email' : 'Reset your SecureVault password';
    const action = registration ? 'verify your email address' : 'reset your password';
    const text = `Use ${code} to ${action}. This code expires in 10 minutes. If you did not request this, you can ignore this email.`;

    try {
      await this.transporter.sendMail({
        from: env.MAIL_FROM ?? env.MAIL_USER,
        to,
        subject,
        text,
      });
    } catch (error) {
      logger.error({ err: error, purpose }, 'SMTP delivery failed');
      throw new ServiceUnavailableError('Email could not be sent. Please try again later.');
    }
  }
}
