import { getResendClient } from './client';
import { verificationEmailHtml, verificationEmailText } from './templates/verification';
import { env } from '@/lib/env';

/**
 * Send a verification email to a newly registered user.
 * Logs errors but does NOT throw — the registration flow continues regardless.
 * Logs never include the recipient email, user name or raw token.
 */
export async function sendVerificationEmail(
  email: string,
  userName: string,
  rawToken: string,
  redirect?: string | null,
): Promise<{ success: boolean; error?: string }> {
  try {
    const resend = getResendClient();

    const response = await resend.emails.send({
      from: env.RESEND_FROM,
      to: email,
      subject: 'Verificá tu email — Cosmetología Lu',
      html: verificationEmailHtml(userName, rawToken, redirect),
      text: verificationEmailText(userName, rawToken, redirect),
    });

    if (response.error) {
      console.error('sendVerificationEmail: Resend API error', {
        name: response.error.name,
        message: response.error.message,
        statusCode: response.error.statusCode,
      });
      return { success: false, error: JSON.stringify(response.error) };
    }

    return { success: true };
  } catch (err) {
    console.error(
      'sendVerificationEmail: unexpected error',
      err instanceof Error ? err.message : String(err),
    );
    return { success: false, error: String(err) };
  }
}
