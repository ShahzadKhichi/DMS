import nodemailer, { type Transporter } from 'nodemailer';
import { injectable } from 'tsyringe';
import { env } from '../../config';
import { logger } from '../../config/logger';
import { ServiceUnavailableError } from '../../shared/errors';
import { createOtpEmailContent, type EmailPurpose } from './otpEmailTemplate';

export type { EmailPurpose } from './otpEmailTemplate';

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
          connectionTimeout: 10_000,
          greetingTimeout: 10_000,
          socketTimeout: 30_000,
        })
      : null;
  }

  async sendOtp(to: string, code: string, purpose: EmailPurpose): Promise<void> {
    if (!this.transporter || !env.MAIL_USER) {
      throw new ServiceUnavailableError('Email delivery is not configured');
    }

    const content = createOtpEmailContent(code, purpose);

    try {
      await this.transporter.sendMail({
        from: env.MAIL_FROM ?? env.MAIL_USER,
        to,
        subject: content.subject,
        text: content.text,
        html: content.html,
      });
    } catch (error) {
      logger.error({ err: error, purpose }, 'SMTP delivery failed');
      throw new ServiceUnavailableError('Email could not be sent. Please try again later.');
    }
  }
}
