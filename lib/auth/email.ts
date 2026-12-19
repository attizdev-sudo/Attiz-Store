import { Resend } from 'resend';
// NOTE: Resend is instantiated lazily inside each function so that
// process.env is read at request time (runtime), not at module load (build time).
const FROM_EMAIL = () => process.env.RESEND_FROM_EMAIL || 'no-reply@attiz.in';
const APP_URL = () => process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';


// ──────────────────────────────────────────────────────────────────────────────
// HTML Email Template — Verification
// ──────────────────────────────────────────────────────────────────────────────
function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildVerificationEmailHtml(firstName: string, verifyUrl: string): string {
  const safeFirstName = escapeHtml(firstName || 'there');
  const safeVerifyUrl = escapeHtml(verifyUrl);
  const year = new Date().getFullYear();
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Verify your ATTIZ account</title>
</head>
<body style="margin:0;padding:0;background:#FAF8F5;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#FAF8F5;padding:48px 24px;">
    <tr>
      <td align="center">
        <table width="520" cellpadding="0" cellspacing="0" style="background:#ffffff;border:3px solid #111111;box-shadow:8px 8px 0 0 #111111;max-width:520px;width:100%;">

          <!-- Header -->
          <tr>
            <td style="background:#111111;padding:20px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="color:#FFCB05;font-size:22px;font-weight:900;letter-spacing:0.2em;text-transform:uppercase;">
                    ATTIZ
                  </td>
                  <td align="right">
                    <span style="background:#FFCB05;color:#111111;font-size:9px;font-weight:800;letter-spacing:0.2em;text-transform:uppercase;padding:4px 10px;display:inline-block;">
                      EMAIL VERIFICATION
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px 32px;">
              <h1 style="font-size:22px;font-weight:900;color:#111111;letter-spacing:0.08em;text-transform:uppercase;margin:0 0 12px 0;border-bottom:3px solid #FFCB05;padding-bottom:12px;">
                Hey ${safeFirstName}!
              </h1>
              <p style="font-size:14px;color:#444444;line-height:1.7;margin:16px 0 28px 0;">
                Thank you for creating an ATTIZ account. Please verify your email address
                to activate your account and start shopping.
              </p>

              <!-- CTA Button -->
              <table cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
                <tr>
                  <td>
                    <a href="${safeVerifyUrl}"
                       style="display:inline-block;background:#111111;color:#FFCB05;font-size:11px;font-weight:800;letter-spacing:0.2em;text-transform:uppercase;text-decoration:none;padding:14px 32px;border:3px solid #111111;box-shadow:4px 4px 0 0 #E63B2E;">
                      VERIFY EMAIL ADDRESS
                    </a>
                  </td>
                </tr>
              </table>

              <p style="font-size:11px;color:#999999;line-height:1.6;margin:0 0 24px 0;">
                This link expires in <strong>24 hours</strong>. If you did not create an ATTIZ account,
                you can safely ignore this email.
              </p>

              <!-- Divider -->
              <hr style="border:none;border-top:2px solid #EEEEEE;margin:24px 0;" />

              <p style="font-size:10px;color:#BBBBBB;letter-spacing:0.1em;text-transform:uppercase;margin:0 0 6px 0;">
                If the button above does not work, copy and paste this URL:
              </p>
              <p style="font-size:10px;color:#E63B2E;word-break:break-all;margin:0;">
                ${safeVerifyUrl}
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#F5F5F5;border-top:2px solid #EEEEEE;padding:16px 32px;text-align:center;">
              <p style="font-size:10px;color:#AAAAAA;margin:0;letter-spacing:0.1em;text-transform:uppercase;">
                &copy; ${year} ATTIZ. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ──────────────────────────────────────────────────────────────────────────────
// Email: Send Verification Email
// ──────────────────────────────────────────────────────────────────────────────
export async function sendVerificationEmail(
  toEmail: string,
  token: string,
  firstName: string
): Promise<void> {
  // Instantiate lazily so env vars are read at runtime, not build time
  const resend = new Resend(process.env.RESEND_API_KEY);
  const verifyUrl = `${APP_URL()}/api/auth/verify-email?token=${token}`;

  const { error } = await resend.emails.send({
    from: `ATTIZ <${FROM_EMAIL()}>`,
    to: toEmail,
    subject: 'Verify your ATTIZ account email',
    html: buildVerificationEmailHtml(firstName, verifyUrl),
  });

  if (error) {
    throw new Error(`Resend API error: ${JSON.stringify(error)}`);
  }
}

function buildPasswordResetEmailHtml(firstName: string, resetUrl: string): string {
  const safeFirstName = escapeHtml(firstName || 'there');
  const safeResetUrl = escapeHtml(resetUrl);
  const year = new Date().getFullYear();
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Reset your ATTIZ password</title>
</head>
<body style="margin:0;padding:0;background:#FAF8F5;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#FAF8F5;padding:48px 24px;">
    <tr>
      <td align="center">
        <table width="520" cellpadding="0" cellspacing="0" style="background:#ffffff;border:3px solid #111111;box-shadow:8px 8px 0 0 #111111;max-width:520px;width:100%;">
          <tr>
            <td style="background:#111111;padding:20px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="color:#FFCB05;font-size:22px;font-weight:900;letter-spacing:0.2em;text-transform:uppercase;">
                    ATTIZ
                  </td>
                  <td align="right">
                    <span style="background:#FFCB05;color:#111111;font-size:9px;font-weight:800;letter-spacing:0.2em;text-transform:uppercase;padding:4px 10px;display:inline-block;">
                      PASSWORD RESET
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:40px 32px;">
              <h1 style="font-size:22px;font-weight:900;color:#111111;letter-spacing:0.08em;text-transform:uppercase;margin:0 0 12px 0;border-bottom:3px solid #FFCB05;padding-bottom:12px;">
                Hey ${safeFirstName}!
              </h1>
              <p style="font-size:14px;color:#444444;line-height:1.7;margin:16px 0 28px 0;">
                We received a request to reset your ATTIZ account password. Click the button below to choose a new password.
              </p>
              <table cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
                <tr>
                  <td>
                    <a href="${safeResetUrl}"
                       style="display:inline-block;background:#111111;color:#FFCB05;font-size:11px;font-weight:800;letter-spacing:0.2em;text-transform:uppercase;text-decoration:none;padding:14px 32px;border:3px solid #111111;box-shadow:4px 4px 0 0 #E63B2E;">
                      RESET PASSWORD
                    </a>
                  </td>
                </tr>
              </table>
              <p style="font-size:11px;color:#999999;line-height:1.6;margin:0 0 24px 0;">
                This link expires in <strong>1 hour</strong>. If you did not request a password reset, you can safely ignore this email.
              </p>
              <hr style="border:none;border-top:2px solid #EEEEEE;margin:24px 0;" />
              <p style="font-size:10px;color:#BBBBBB;letter-spacing:0.1em;text-transform:uppercase;margin:0 0 6px 0;">
                If the button above does not work, copy and paste this URL:
              </p>
              <p style="font-size:10px;color:#E63B2E;word-break:break-all;margin:0;">
                ${safeResetUrl}
              </p>
            </td>
          </tr>
          <tr>
            <td style="background:#F5F5F5;border-top:2px solid #EEEEEE;padding:16px 32px;text-align:center;">
              <p style="font-size:10px;color:#AAAAAA;margin:0;letter-spacing:0.1em;text-transform:uppercase;">
                &copy; ${year} ATTIZ. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendPasswordResetEmail(
  toEmail: string,
  token: string,
  firstName: string
): Promise<void> {
  const resend = new Resend(process.env.RESEND_API_KEY);
  const resetUrl = `${APP_URL()}/reset-password?token=${token}`;

  const { error } = await resend.emails.send({
    from: `ATTIZ <${FROM_EMAIL()}>`,
    to: toEmail,
    subject: 'Reset your ATTIZ account password',
    html: buildPasswordResetEmailHtml(firstName, resetUrl),
  });

  if (error) {
    throw new Error(`Resend API error: ${JSON.stringify(error)}`);
  }
}

export interface NewOrderNotificationPayload {
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  shippingAddress: string;
  paymentMode: string;
  paidAmount: number;
  totalPrice: number;
  subtotal: number;
  discount: number;
  tax: number;
  shippingProvider?: string;
  items: Array<{
    title: string;
    size?: string | null;
    color?: string | null;
    sku?: string | null;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }>;
}

function buildOrderEmailHtml(
  payload: NewOrderNotificationPayload,
  options: {
    badge: string;
    heading: string;
    intro: string;
    ctaLabel: string;
    ctaUrl: string;
    includeSku?: boolean;
  }
): string {
  const year = new Date().getFullYear();
  const itemsRows = payload.items
    .map((item) => {
      const variantLabel = [
        item.size ? `Size: ${escapeHtml(item.size)}` : '',
        item.color ? `Color: ${escapeHtml(item.color)}` : '',
      ]
        .filter(Boolean)
        .join(' · ');
      const skuLine =
        options.includeSku && item.sku
          ? `<div style="font-size:10px;color:#777;">SKU: ${escapeHtml(item.sku)}</div>`
          : '';
      return `<tr>
        <td style="padding:10px 8px;border-bottom:1px solid #eee;font-size:12px;color:#111;">
          <strong>${escapeHtml(item.title)}</strong>
          ${variantLabel ? `<div style="font-size:11px;color:#555;">${variantLabel}</div>` : ''}
          ${skuLine}
        </td>
        <td align="center" style="padding:10px 8px;border-bottom:1px solid #eee;font-size:12px;color:#111;">${item.quantity}</td>
        <td align="right" style="padding:10px 8px;border-bottom:1px solid #eee;font-size:12px;color:#111;">₹${Math.round(item.subtotal).toLocaleString('en-IN')}</td>
      </tr>`;
    })
    .join('');

  const balanceDue = Math.max(0, Math.round(payload.totalPrice - payload.paidAmount));

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${escapeHtml(options.heading)}</title>
</head>
<body style="margin:0;padding:0;background:#FAF8F5;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#FAF8F5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="580" cellpadding="0" cellspacing="0" style="background:#ffffff;border:3px solid #111111;box-shadow:8px 8px 0 0 #111111;max-width:580px;width:100%;">
          <tr>
            <td style="background:#111111;padding:18px 24px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="color:#FFCB05;font-size:20px;font-weight:900;letter-spacing:0.18em;text-transform:uppercase;">
                    ATTIZ
                  </td>
                  <td align="right">
                    <span style="background:#FFCB05;color:#111111;font-size:9px;font-weight:800;letter-spacing:0.18em;text-transform:uppercase;padding:4px 10px;display:inline-block;">
                      ${escapeHtml(options.badge)}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 24px;">
              <h1 style="font-size:20px;font-weight:900;color:#111111;margin:0 0 6px 0;text-transform:uppercase;">
                ${escapeHtml(options.heading)}
              </h1>
              <p style="font-size:12px;color:#555555;margin:0 0 12px 0;line-height:1.5;">
                ${escapeHtml(options.intro)}
              </p>
              <p style="font-size:12px;color:#555555;margin:0 0 20px 0;">
                Payment: <strong>${escapeHtml(payload.paymentMode)}</strong> · Paid: <strong>₹${Math.round(payload.paidAmount).toLocaleString('en-IN')}</strong>${balanceDue > 0 ? ` · Balance on Delivery (COD): <strong>₹${balanceDue.toLocaleString('en-IN')}</strong>` : ''}
              </p>

              <table width="100%" cellpadding="0" cellspacing="0" style="background:#FAF8F5;border:1px solid #ddd;padding:12px;margin-bottom:20px;">
                <tr>
                  <td style="padding:12px;font-size:12px;color:#222;line-height:1.6;">
                    <div style="font-size:10px;font-weight:800;letter-spacing:0.15em;text-transform:uppercase;color:#777;margin-bottom:4px;">Delivery Details</div>
                    <strong>${escapeHtml(payload.customerName)}</strong><br/>
                    Phone: ${escapeHtml(payload.customerPhone)}${payload.customerEmail ? ` · Email: ${escapeHtml(payload.customerEmail)}` : ''}<br/>
                    ${escapeHtml(payload.shippingAddress)}
                  </td>
                </tr>
              </table>

              <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:18px;border-collapse:collapse;">
                <thead>
                  <tr style="background:#111111;color:#FFCB05;font-size:10px;text-transform:uppercase;letter-spacing:0.12em;">
                    <th align="left" style="padding:8px;">Item</th>
                    <th align="center" style="padding:8px;">Qty</th>
                    <th align="right" style="padding:8px;">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  ${itemsRows}
                </tbody>
              </table>

              <table width="100%" cellpadding="0" cellspacing="0" style="font-size:12px;color:#222;margin-bottom:24px;">
                <tr>
                  <td style="padding:3px 0;color:#666;">Subtotal</td>
                  <td align="right" style="padding:3px 0;">₹${Math.round(payload.subtotal).toLocaleString('en-IN')}</td>
                </tr>
                ${payload.discount > 0 ? `<tr><td style="padding:3px 0;color:#666;">Discount</td><td align="right" style="padding:3px 0;color:#E63B2E;">-₹${Math.round(payload.discount).toLocaleString('en-IN')}</td></tr>` : ''}
                ${payload.tax > 0 ? `<tr><td style="padding:3px 0;color:#666;">Tax (GST)</td><td align="right" style="padding:3px 0;">₹${Math.round(payload.tax).toLocaleString('en-IN')}</td></tr>` : ''}
                <tr>
                  <td style="padding:8px 0 0 0;border-top:2px solid #111;font-weight:900;font-size:14px;">Total Order Value</td>
                  <td align="right" style="padding:8px 0 0 0;border-top:2px solid #111;font-weight:900;font-size:14px;">₹${Math.round(payload.totalPrice).toLocaleString('en-IN')}</td>
                </tr>
              </table>

              <table cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <a href="${escapeHtml(options.ctaUrl)}"
                       style="display:inline-block;background:#111111;color:#FFCB05;font-size:11px;font-weight:800;letter-spacing:0.18em;text-transform:uppercase;text-decoration:none;padding:12px 24px;border:2px solid #111111;">
                      ${escapeHtml(options.ctaLabel)}
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background:#F5F5F5;border-top:1px solid #E5E5E5;padding:12px 24px;text-align:center;">
              <p style="font-size:10px;color:#999999;margin:0;letter-spacing:0.1em;text-transform:uppercase;">
                &copy; ${year} ATTIZ · Support: support@attiz.in
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendNewOrderNotificationEmail(
  payload: NewOrderNotificationPayload
): Promise<void> {
  if (!process.env.RESEND_API_KEY) {
    console.warn('RESEND_API_KEY not configured — skipping team@attiz.in order notification.');
    return;
  }

  const recipient = process.env.ORDER_NOTIFICATION_EMAIL || 'team@attiz.in';
  const resend = new Resend(process.env.RESEND_API_KEY);
  const html = buildOrderEmailHtml(payload, {
    badge: 'NEW ORDER RECEIVED',
    heading: `Order #${payload.orderNumber}`,
    intro: `A new order has been placed by ${payload.customerName}.`,
    ctaLabel: 'VIEW IN ADMIN PANEL',
    ctaUrl: `${APP_URL()}/admin`,
    includeSku: true,
  });

  const { error } = await resend.emails.send({
    from: `ATTIZ Orders <${FROM_EMAIL()}>`,
    to: recipient,
    subject: `New Order #${payload.orderNumber} — ₹${Math.round(payload.totalPrice).toLocaleString('en-IN')} (${payload.customerName})`,
    html,
  });

  if (error) {
    throw new Error(`Resend API error: ${JSON.stringify(error)}`);
  }
}

export async function sendCustomerOrderConfirmationEmail(
  payload: NewOrderNotificationPayload
): Promise<void> {
  if (!process.env.RESEND_API_KEY || !payload.customerEmail) {
    return;
  }

  const resend = new Resend(process.env.RESEND_API_KEY);
  const html = buildOrderEmailHtml(payload, {
    badge: 'ORDER CONFIRMED',
    heading: `Thank you, ${payload.customerName}!`,
    intro: `Your ATTIZ order #${payload.orderNumber} is confirmed. We'll notify you as soon as it ships.`,
    ctaLabel: 'VIEW YOUR ORDER',
    ctaUrl: `${APP_URL()}/orders/${payload.orderId}`,
    includeSku: false,
  });

  const { error } = await resend.emails.send({
    from: `ATTIZ <${FROM_EMAIL()}>`,
    to: payload.customerEmail,
    subject: `Order Confirmed #${payload.orderNumber} — ATTIZ`,
    html,
  });

  if (error) {
    throw new Error(`Resend API error: ${JSON.stringify(error)}`);
  }
}
