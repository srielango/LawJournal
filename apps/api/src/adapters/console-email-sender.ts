import type { EmailMessage, EmailSender } from '../ports/email-sender.js';

/**
 * Local-first email adapter that logs outbound notifications instead of calling an external provider.
 */
export class ConsoleEmailSender implements EmailSender {
  async send(message: EmailMessage): Promise<void> {
    console.info('[local-email]', {
      to: message.to,
      subject: message.subject,
    });
  }
}
