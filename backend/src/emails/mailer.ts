import { mailTransporter } from '../config/integrations';
import { env } from '../config/env';

export interface EmailSendResult {
  sent: boolean;
  status: 'sent' | 'skipped_unconfigured' | 'failed';
  messageId?: string;
}

export function escapeHtml(input: string): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapEmailLayout(title: string, bodyHtml: string): string {
  return `
    <div style="font-family: 'Helvetica Neue', Arial, sans-serif; background:#FBF9F6; padding:32px 16px; color:#171717;">
      <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #E7E1D8; border-radius:12px; overflow:hidden;">
        <div style="background:#1E2421; color:#FBF9F6; padding:24px 32px;">
          <div style="font-size:20px; font-weight:600; letter-spacing:0.04em;">ShopSphere</div>
          <div style="font-size:12px; color:#C9C2B6; margin-top:4px;">Discover. Shop. Experience.</div>
        </div>
        <div style="padding:32px;">
          <h1 style="font-size:20px; margin:0 0 16px; color:#171717;">${escapeHtml(title)}</h1>
          ${bodyHtml}
        </div>
        <div style="padding:16px 32px; background:#F5F1EB; font-size:12px; color:#6B655B; border-top:1px solid #E7E1D8;">
          © ${new Date().getFullYear()} ShopSphere. If you did not request this email, please ignore it.
        </div>
      </div>
    </div>
  `;
}

export async function sendEmail(to: string, subject: string, html: string): Promise<EmailSendResult> {
  if (!mailTransporter) {
    if (!env.isTest) {
      console.warn(`[Mailer] SMTP not configured — skipped email "${subject}" to ${to}`);
    }
    return { sent: false, status: 'skipped_unconfigured' };
  }

  try {
    const info = await mailTransporter.sendMail({
      from: env.SMTP_FROM,
      to,
      subject,
      html,
    });
    return { sent: true, status: 'sent', messageId: info.messageId };
  } catch (err) {
    console.error('[Mailer] Failed to send email:', err instanceof Error ? err.message : err);
    return { sent: false, status: 'failed' };
  }
}

export async function sendVerificationEmail(to: string, firstName: string, token: string) {
  const verifyUrl = `${env.FRONTEND_URL}/verify-email?token=${encodeURIComponent(token)}`;
  const html = wrapEmailLayout(
    'Verify your ShopSphere email',
    `
      <p style="line-height:1.6;">Hi ${escapeHtml(firstName)}, welcome to ShopSphere. Please confirm your email address to complete account setup.</p>
      <p style="margin:24px 0;">
        <a href="${escapeHtml(verifyUrl)}" style="display:inline-block; background:#1E2421; color:#ffffff; text-decoration:none; padding:12px 24px; border-radius:8px; font-weight:600;">Verify Email</a>
      </p>
      <p style="font-size:12px; color:#6B655B;">This link expires in 24 hours. Or copy: ${escapeHtml(verifyUrl)}</p>
    `,
  );
  return sendEmail(to, 'Verify your ShopSphere account', html);
}

export async function sendPasswordResetEmail(to: string, firstName: string, token: string) {
  const resetUrl = `${env.FRONTEND_URL}/reset-password?token=${encodeURIComponent(token)}`;
  const html = wrapEmailLayout(
    'Reset your password',
    `
      <p style="line-height:1.6;">Hi ${escapeHtml(firstName)}, we received a request to reset your ShopSphere password.</p>
      <p style="margin:24px 0;">
        <a href="${escapeHtml(resetUrl)}" style="display:inline-block; background:#1E2421; color:#ffffff; text-decoration:none; padding:12px 24px; border-radius:8px; font-weight:600;">Reset Password</a>
      </p>
      <p style="font-size:12px; color:#6B655B;">This link expires in 1 hour. If you did not request a reset, your password remains unchanged.</p>
    `,
  );
  return sendEmail(to, 'Reset your ShopSphere password', html);
}

export async function sendOrderConfirmationEmail(
  to: string,
  order: {
    orderNumber: string;
    totalAmount: string;
    items: Array<{ productName: string; quantity: number; totalPrice: string }>;
  },
) {
  const rows = order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:8px 0; border-bottom:1px solid #EFEAE2;">${escapeHtml(item.productName)} × ${Number(item.quantity)}</td>
        <td style="padding:8px 0; border-bottom:1px solid #EFEAE2; text-align:right;">$${escapeHtml(item.totalPrice)}</td>
      </tr>`,
    )
    .join('');

  const html = wrapEmailLayout(
    `Order confirmed — ${order.orderNumber}`,
    `
      <p style="line-height:1.6;">Thank you for shopping with ShopSphere. Your payment has been verified and your order is being prepared.</p>
      <table style="width:100%; border-collapse:collapse; margin:16px 0; font-size:14px;">
        ${rows}
        <tr>
          <td style="padding:12px 0; font-weight:600;">Total Paid</td>
          <td style="padding:12px 0; text-align:right; font-weight:600;">$${escapeHtml(order.totalAmount)}</td>
        </tr>
      </table>
      <p style="margin:24px 0;">
        <a href="${escapeHtml(env.FRONTEND_URL)}/account/orders" style="display:inline-block; background:#1E2421; color:#ffffff; text-decoration:none; padding:12px 24px; border-radius:8px; font-weight:600;">Track Order</a>
      </p>
    `,
  );
  return sendEmail(to, `Order Confirmed: ${order.orderNumber}`, html);
}

export async function sendOrderStatusEmail(
  to: string,
  orderNumber: string,
  status: string,
  trackingNumber?: string | null,
) {
  const html = wrapEmailLayout(
    `Order update — ${orderNumber}`,
    `
      <p style="line-height:1.6;">Your order <strong>${escapeHtml(orderNumber)}</strong> is now <strong>${escapeHtml(status)}</strong>.</p>
      ${trackingNumber ? `<p style="line-height:1.6;">Tracking number: <strong>${escapeHtml(trackingNumber)}</strong></p>` : ''}
      <p style="margin:24px 0;">
        <a href="${escapeHtml(env.FRONTEND_URL)}/account/orders" style="display:inline-block; background:#1E2421; color:#ffffff; text-decoration:none; padding:12px 24px; border-radius:8px; font-weight:600;">View Order Details</a>
      </p>
    `,
  );
  return sendEmail(to, `ShopSphere Order ${orderNumber}: ${status}`, html);
}
