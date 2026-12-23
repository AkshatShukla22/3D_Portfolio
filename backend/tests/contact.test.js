import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { validateContact } from '../utils/contactValidation.js';
import { sendContactEmail, buildContactEmailContent } from '../services/contactEmail.js';
import { createContactRateLimit } from '../middleware/contactRateLimit.js';
import { submitContact } from '../controllers/contactController.js';
import Contact from '../models/Contact.js';
import Hero from '../models/Hero.js';

const valid = { name: 'Test Visitor', email: 'visitor@example.com', subject: 'Project enquiry', message: 'I would like to discuss a web project.', website: '' };

test('contact validation rejects malformed, oversized, injected and honeypot input', () => {
  assert.equal(validateContact(valid).subject, valid.subject);
  for (const body of [null, [], { ...valid, name: {} }, { ...valid, email: 'not-an-email' }, { ...valid, subject: 'Hi\nBcc: injected@example.com' }, { ...valid, name: '\nA' }, { ...valid, message: 'x'.repeat(2001) }, { ...valid, website: 'spam' }]) {
    assert.equal(validateContact(body), null);
  }
  assert.equal(validateContact({ ...valid, name: ' Test Visitor ' }).name, 'Test Visitor');
});

test('contact rate limit expires and sends Retry-After', () => {
  let time = 0, passed = 0;
  const limit = createContactRateLimit({ now: () => time, maximum: 2, windowMs: 1000 });
  const result = { status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; }, set(key, value) { this[key] = value; } };
  for (let i = 0; i < 3; i++) limit({ ip: 'test-ip' }, result, () => passed++);
  assert.equal(passed, 2);
  assert.equal(result.code, 429);
  assert.equal(result['Retry-After'], '1');
  time = 1001;
  limit({ ip: 'test-ip' }, result, () => passed++);
  assert.equal(passed, 3);
});

test('email payload and public endpoint: no false success or leaked data', async () => {
  const previous = Object.fromEntries(['RESEND_API_KEY', 'CONTACT_FROM_EMAIL', 'CONTACT_TO_EMAIL'].map(key => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  const originalCreate = Contact.create;
  const originalFindOne = Hero.findOne;
  let configuredEmail = 'owner@example.com';
  Hero.findOne = () => ({ select: () => ({ lean: async () => ({ contactLinks: configuredEmail ? [{ type: 'email', value: configuredEmail }] : [] }) }) });
  let mailCalls = 0;
  const app = express();
  app.use(express.json({ limit: '8kb' }));
  app.post('/api/contact', submitContact);
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}/api/contact`;
  const post = body => originalFetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  try {
    delete process.env.RESEND_API_KEY;
    delete process.env.CONTACT_FROM_EMAIL;
    assert.equal((await post(valid)).status, 503);
    assert.equal((await post({ ...valid, email: {} })).status, 400);
    process.env.RESEND_API_KEY = 'test-key-not-real';
    process.env.CONTACT_FROM_EMAIL = 'Portfolio <contact@example.com>';
    process.env.CONTACT_TO_EMAIL = 'owner@example.com';
    globalThis.fetch = async (endpoint, options) => {
      mailCalls++;
      assert.equal(endpoint, 'https://api.resend.com/emails');
      const payload = JSON.parse(options.body);
      assert.equal(payload.reply_to, valid.email);
      assert.equal(payload.from, process.env.CONTACT_FROM_EMAIL);
      assert.deepEqual(payload.to, ['owner@example.com']);
      assert.equal(payload.text.includes(valid.message), true);
      return { ok: true, json: async () => ({ id: 'test-email-id' }) };
    };
    Contact.create = async body => { assert.equal(body.name, valid.name); return { ...body, privateData: 'must-not-leak' }; };
    const success = await post(valid);
    assert.equal(success.status, 201);
    const result = await success.json();
    assert.equal(result.emailSent, true);
    assert.equal(result.data, undefined);
    assert.equal(mailCalls, 1);
    configuredEmail = '';
    assert.equal((await post({ ...valid, recipient: 'attacker@example.com' })).status, 503);
    assert.equal(mailCalls, 1);
    configuredEmail = 'owner@example.com';
    globalThis.fetch = async () => ({ ok: false, json: async () => ({ message: 'private provider detail' }) });
    const failed = await post(valid);
    assert.equal(failed.status, 502);
    assert.equal((await failed.text()).includes('private provider detail'), false);
    await assert.rejects(() => sendContactEmail({ ...valid, recipient: configuredEmail }, async () => ({ ok: true, json: async () => ({}) })), /CONTACT_MAIL_FAILED/);
  } finally {
    globalThis.fetch = originalFetch;
    Contact.create = originalCreate;
    Hero.findOne = originalFindOne;
    for (const [key, value] of Object.entries(previous)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    await new Promise(resolve => server.close(resolve));
  }
});

test('SMTP uses server sender, saved recipient and visitor reply address; rejects failed delivery', async () => {
  const keys = ['RESEND_API_KEY', 'CONTACT_FROM_EMAIL', 'MAIL_HOST', 'MAIL_PORT', 'MAIL_USER', 'MAIL_PASS', 'MAIL_FROM'];
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  try {
    delete process.env.RESEND_API_KEY;
    delete process.env.CONTACT_FROM_EMAIL;
    Object.assign(process.env, { MAIL_HOST: 'smtp.example.com', MAIL_PORT: '587', MAIL_USER: 'test', MAIL_PASS: 'test', MAIL_FROM: 'Portfolio <sender@example.com>' });
    let closed = 0;
    const factory = () => ({ sendMail: async payload => {
      assert.equal(payload.to, 'admin@example.com');
      assert.equal(payload.from, process.env.MAIL_FROM);
      assert.equal(payload.replyTo, valid.email);
      assert.equal(payload.html.includes(valid.message), true);
      assert.equal(payload.text.includes(valid.message), true);
      return { accepted: ['admin@example.com'], rejected: [] };
    }, close() { closed++; } });
    await sendContactEmail({ ...valid, recipient: 'admin@example.com' }, undefined, factory);
    assert.equal(closed, 1);
    await assert.rejects(() => sendContactEmail({ ...valid, recipient: 'admin@example.com' }, undefined, () => ({ sendMail: async () => ({ accepted: [], rejected: ['admin@example.com'] }), close() {} })), /CONTACT_MAIL_FAILED/);
  } finally {
    for (const [key, value] of Object.entries(previous)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
  }
});

test('contact email template escapes HTML and formats editorial layout cleanly', () => {
  const { subjectLine, text, html } = buildContactEmailContent({
    name: 'Jane <script>alert(1)</script> Doe',
    email: 'jane@example.com',
    subject: 'Role & "Project" Inquiry',
    message: 'Line one\nLine two with <b>bold</b>',
    ownerName: 'Akshat Shukla',
    sentAt: new Date('2026-09-12T10:30:00Z'),
  });
  assert.equal(subjectLine, 'Portfolio · Role & "Project" Inquiry');
  assert.equal(text.includes('Line one\nLine two with <b>bold</b>'), true);
  assert.equal(html.includes('<script>'), false);
  assert.equal(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), true);
  assert.equal(html.includes('Line one<br />Line two with &lt;b&gt;bold&lt;/b&gt;'), true);
  assert.equal(html.includes('Open Correspondence'), true);
  assert.equal(html.includes('Sep 12, 2026'), true);
});
