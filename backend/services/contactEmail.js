import nodemailer from 'nodemailer';

const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => HTML_ESCAPE_MAP[char]);
}

function formatEmailTimestamp(date = new Date()) {
  const formatted = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'UTC',
  }).format(date);
  return `${formatted} UTC`;
}

export function buildContactEmailContent({
  name,
  email,
  subject,
  message,
  ownerName = 'Akshat Shukla',
  sentAt = new Date(),
}) {
  const cleanOwner = (typeof ownerName === 'string' && ownerName.trim()) ? ownerName.trim() : 'Akshat Shukla';
  const ownerFirstName = cleanOwner.split(/\s+/)[0] || 'Akshat';
  const timestamp = formatEmailTimestamp(sentAt);
  const subjectLine = `Portfolio · ${subject}`;

  const text = [
    'OPEN CORRESPONDENCE // PORTFOLIO',
    '────────────────────────────────────────',
    `Subject : ${subject}`,
    `From    : ${name}`,
    `Email   : ${email}`,
    `Sent    : ${timestamp}`,
    '────────────────────────────────────────',
    '',
    message,
    '',
    '────────────────────────────────────────',
    `${cleanOwner} · Software Developer`,
    `Reply directly to respond to ${name}.`,
  ].join('\n');

  const safeOwnerUpper = escapeHtml(cleanOwner.toUpperCase());
  const safeOwnerFirst = escapeHtml(ownerFirstName);
  const safeName = escapeHtml(name);
  const safeFirstNameUpper = escapeHtml((name.split(/\s+/)[0] || name).toUpperCase());
  const safeEmail = escapeHtml(email);
  const safeSubject = escapeHtml(subject);
  const safeTimestamp = escapeHtml(timestamp);
  const safeMessageHtml = escapeHtml(message).replace(/\r\n|\r|\n/g, '<br />');
  const previewText = escapeHtml(`${name} (${email}): ${message.replace(/\s+/g, ' ').slice(0, 120)}`);
  const mailtoHref = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`Re: ${subject}`)}`;

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeSubject}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#FFFFFF;color:#F2F0EF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
    <span style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;visibility:hidden;mso-hide:all;">${previewText}</span>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#FFFFFF" style="background-color:#FFFFFF;width:100%;">
      <tr>
        <td align="center" style="padding:32px 14px;">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" bgcolor="#070707" style="width:100%;max-width:600px;background-color:#070707;border:1px solid #251012;">
            <tr>
              <td style="height:2px;background-color:#C8102E;font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td style="padding:18px 28px;border-bottom:1px solid #251012;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="font-size:10px;letter-spacing:2.2px;text-transform:uppercase;color:#9C8D88;">
                      Open Correspondence &nbsp;/&nbsp; Portfolio
                    </td>
                    <td align="right" style="font-size:14px;line-height:1;color:#C8102E;">
                      &#10022;
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 28px 22px;">
                <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#9C8D88;margin:0 0 10px;">
                  New Inquiry
                </div>
                <div style="border-left:2px solid #C8102E;padding-left:14px;">
                  <h1 style="margin:0;font-family:'Arial Narrow',Arial,Helvetica,sans-serif;font-size:28px;line-height:1.08;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#F2F0EF;">
                    ${safeSubject}<span style="color:#C8102E;">.</span>
                  </h1>
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:0 28px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid #251012;">
                  <tr>
                    <td style="padding:12px 0;border-bottom:1px solid #251012;width:110px;font-size:10px;letter-spacing:1.8px;text-transform:uppercase;color:#9C8D88;">
                      From
                    </td>
                    <td style="padding:12px 0;border-bottom:1px solid #251012;font-size:14px;font-weight:500;color:#F2F0EF;">
                      ${safeName}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:12px 0;border-bottom:1px solid #251012;width:110px;font-size:10px;letter-spacing:1.8px;text-transform:uppercase;color:#9C8D88;">
                      Email
                    </td>
                    <td style="padding:12px 0;border-bottom:1px solid #251012;font-size:14px;">
                      <a href="mailto:${encodeURIComponent(email)}" style="color:#F2F0EF;text-decoration:none;border-bottom:1px solid #C8102E;padding-bottom:1px;">${safeEmail}</a>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:12px 0;border-bottom:1px solid #251012;width:110px;font-size:10px;letter-spacing:1.8px;text-transform:uppercase;color:#9C8D88;">
                      Received
                    </td>
                    <td style="padding:12px 0;border-bottom:1px solid #251012;font-size:13px;color:#9C8D88;">
                      ${safeTimestamp}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:20px 28px 16px;">
                <span style="font-size:11px;letter-spacing:5px;color:#750D11;">&#10022; &middot; &#10022; &middot; &#10022;</span>
              </td>
            </tr>
            <tr>
              <td style="padding:0 28px 28px;">
                <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#9C8D88;margin:0 0 10px;">
                  Message
                </div>
                <div style="font-size:15px;line-height:1.75;color:#F2F0EF;word-break:break-word;">
                  ${safeMessageHtml}
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:4px 28px 30px;">
                <a href="${mailtoHref}" style="display:inline-block;color:#F2F0EF;text-decoration:none;font-family:'Arial Narrow',Arial,Helvetica,sans-serif;font-size:14px;font-weight:600;letter-spacing:1.4px;text-transform:uppercase;padding:0 0 8px;border-bottom:1px solid #C8102E;">
                  Reply to ${safeFirstNameUpper} &nbsp;<span style="color:#C8102E;">&rarr;</span>
                </a>
              </td>
            </tr>
            <tr>
              <td bgcolor="#020101" style="padding:16px 28px;border-top:1px solid #251012;background-color:#020101;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="font-size:10px;letter-spacing:1.8px;text-transform:uppercase;color:#9C8D88;">
                      ${safeOwnerUpper} &middot; Software Developer
                    </td>
                    <td align="right" style="font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:18px;line-height:1;color:#F2F0EF;">
                      ${safeOwnerFirst}<span style="color:#C8102E;">.</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subjectLine, text, html };
}

export function mailDeliveryConfigured() {
  return Boolean((process.env.RESEND_API_KEY && process.env.CONTACT_FROM_EMAIL)
    || (process.env.MAIL_HOST && process.env.MAIL_PORT && process.env.MAIL_USER && process.env.MAIL_PASS && process.env.MAIL_FROM));
}

export function createSmtpTransport() {
  return nodemailer.createTransport({
    host: process.env.MAIL_HOST,
    port: Number(process.env.MAIL_PORT),
    secure: process.env.MAIL_SECURE === 'true' || Number(process.env.MAIL_PORT) === 465,
    auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });
}

// Credentials stay on the server. Never use the visitor's address as From.
export async function sendContactEmail({ name, email, subject, message, recipient, ownerName }, request = fetch, smtpFactory = createSmtpTransport) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.CONTACT_FROM_EMAIL;
  const to = recipient;
  if (!mailDeliveryConfigured() || !to) throw new Error('CONTACT_MAIL_NOT_CONFIGURED');

  const { subjectLine, text, html } = buildContactEmailContent({ name, email, subject, message, ownerName });

  if (!key || !from) {
    const transport = smtpFactory();
    try {
      const result = await transport.sendMail({
        from: process.env.MAIL_FROM,
        to,
        replyTo: email,
        subject: subjectLine,
        text,
        html,
      });
      if (!result.accepted?.length || result.rejected?.length) throw new Error('CONTACT_MAIL_FAILED');
      return;
    } finally { transport.close(); }
  }
  const response = await request('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: email,
      subject: subjectLine,
      text,
      html,
    }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.id) throw new Error('CONTACT_MAIL_FAILED');
}
