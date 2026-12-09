// Vercel serverless function — POST /api/contact
// Emails each submission to the team and sends the submitter a confirmation, via Resend.

const TO = 'vinay@getlegaci.com';
const FROM = 'Brik <noreply@getlegaci.com>';

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function row(label, value) {
  if (value === undefined || value === null || value === '') return '';
  return `<tr><td style="padding:6px 12px;color:#6b7280;font:500 12px/1.4 ui-sans-serif;text-transform:uppercase;letter-spacing:.05em;vertical-align:top">${escapeHtml(label)}</td><td style="padding:6px 12px;color:#111827;font:400 14px/1.5 ui-sans-serif;white-space:pre-wrap">${escapeHtml(value)}</td></tr>`;
}

async function sendEmail(apiKey, message) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: FROM, ...message }),
  });
  if (!r.ok) {
    throw new Error(`Resend responded ${r.status}: ${await r.text()}`);
  }
}

function confirmationEmail(formType, name) {
  const firstName = name.split(/\s+/)[0];
  const intro = formType === 'audit'
    ? 'Thanks for requesting your free live build. We will reach out within 24 hours to schedule your 45-minute call. Come with a problem you want solved: we will build an example of the solution, and it is yours to keep.'
    : 'Thanks for reaching out. We received your message and will get back to you soon.';
  const html = `<div style="background:#f8f9fa;padding:24px;font-family:ui-sans-serif,system-ui">
    <div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden">
      <div style="padding:18px 20px;border-bottom:1px solid #e5e7eb;background:#0D1B2A;color:#fff">
        <div style="font:600 14px/1.2 ui-sans-serif;letter-spacing:.04em">BRIK</div>
      </div>
      <div style="padding:20px;color:#111827;font:400 15px/1.6 ui-sans-serif">
        <p style="margin:0 0 12px">Hi ${escapeHtml(firstName)},</p>
        <p style="margin:0 0 12px">${escapeHtml(intro)}</p>
        <p style="margin:0;color:#6b7280">Brik · Seattle, WA</p>
      </div>
    </div>
  </div>`;
  const text = `Hi ${firstName},\n\n${intro}\n\nBrik · Seattle, WA`;
  const subject = formType === 'audit'
    ? 'Your free live build request'
    : 'We received your message';
  return { subject, html, text };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Email service not configured' });

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { return res.status(400).json({ error: 'Invalid JSON' }); }
  }
  body = body || {};

  if (body.website) return res.status(200).json({ ok: true });

  const formType = body.formType === 'audit' ? 'audit' : 'contact';
  const name = (body.name || '').trim();
  const email = (body.email || '').trim();

  if (!name || !email) return res.status(400).json({ error: 'Name and email are required' });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: 'Invalid email' });
  if (name.length > 200 || email.length > 200) return res.status(400).json({ error: 'Field too long' });

  const fields = formType === 'audit'
    ? [
        ['Name', name],
        ['Email', email],
        ['Phone', body.phone],
        ['Company', body.company],
        ['Industry', body.industry],
        ['Employees', body.employees],
        ['Trying to solve', body.task],
        ['Referral source', body.referral],
      ]
    : [
        ['Name', name],
        ['Email', email],
        ['Message', body.message],
      ];

  const subject = formType === 'audit'
    ? `[Brik Live Build] ${name}${body.company ? ' · ' + body.company : ''}`
    : `[Brik Contact] ${name}`;

  const html = `<div style="background:#f8f9fa;padding:24px;font-family:ui-sans-serif,system-ui">
    <div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden">
      <div style="padding:18px 20px;border-bottom:1px solid #e5e7eb;background:#0D1B2A;color:#fff">
        <div style="font:600 14px/1.2 ui-sans-serif;letter-spacing:.04em">BRIK · ${formType === 'audit' ? 'LIVE BUILD' : 'CONTACT'} FORM</div>
      </div>
      <table style="width:100%;border-collapse:collapse">${fields.map(([l, v]) => row(l, v)).join('')}</table>
      <div style="padding:14px 20px;border-top:1px solid #e5e7eb;color:#6b7280;font:400 12px/1.4 ui-sans-serif">Submitted via brik.ai · Reply directly to respond to ${escapeHtml(email)}</div>
    </div>
  </div>`;

  const text = fields
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([l, v]) => `${l}: ${v}`)
    .join('\n');

  try {
    await sendEmail(apiKey, { to: [TO], reply_to: email, subject, html, text });
  } catch (e) {
    console.error('Notification email failed', e);
    return res.status(502).json({ error: 'Failed to send' });
  }

  const confirmation = confirmationEmail(formType, name);
  try {
    await sendEmail(apiKey, {
      to: [email],
      reply_to: TO,
      subject: confirmation.subject,
      html: confirmation.html,
      text: confirmation.text,
    });
  } catch (e) {
    console.error('Confirmation email failed', e);
  }

  return res.status(200).json({ ok: true });
}
