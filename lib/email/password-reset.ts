import { getResendClient } from './client';
import { passwordResetHtml, passwordResetText } from './templates/password-reset';
import { env } from '@/lib/env';

/**
 * Send a password reset email to a user.
 * Logs errors but does NOT throw — the forgot-password flow continues regardless.
 * Logs never include the recipient email, user name, user id or raw token.
 */
export async function sendPasswordResetEmail(
  email: string,
  rawToken: string,
  userName: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    const resend = getResendClient();

    const response = await resend.emails.send({
      from: env.RESEND_FROM,
      to: email,
      subject: 'Restablecé tu contraseña — Cosmetología Lu',
      html: passwordResetHtml(rawToken, userName),
      text: passwordResetText(rawToken, userName),
    });

    if (response.error) {
      console.error('sendPasswordResetEmail: Resend API error', {
        name: response.error.name,
        message: response.error.message,
        statusCode: response.error.statusCode,
      });
      return { success: false, error: JSON.stringify(response.error) };
    }

    return { success: true };
  } catch (err) {
    console.error(
      'sendPasswordResetEmail: unexpected error',
      err instanceof Error ? err.message : String(err),
    );
    return { success: false, error: String(err) };
  }
}
