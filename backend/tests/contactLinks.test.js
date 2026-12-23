import test from 'node:test';
import assert from 'node:assert/strict';
import { validateContactLinks, resolveContactRecipient, validateRecipientEmail } from '../utils/contactLinks.js';
import { getHero, updateHero } from '../controllers/heroController.js';
import Hero from '../models/Hero.js';

test('contact entries normalize URLs and only publish filled entries', () => {
  const result = validateContactLinks([
    { type: 'github', value: 'github.com/portfolio', showInHero: true },
    { type: 'instagram', value: '' },
    { type: 'email', value: ' owner@example.com ', showInHero: 'true' },
    { type: 'whatsapp', value: '+91 9876543210' },
  ]);
  assert.equal(result.length, 3);
  assert.equal(result[0].value, 'https://github.com/portfolio');
  assert.equal(result[0].showInHero, true);
  assert.equal(result[1].showInHero, false);
  assert.equal(result[1].value, 'owner@example.com');
});

test('contact settings reject unsafe, duplicate, oversized and malformed values', () => {
  for (const input of [
    {}, Array(21).fill({ type: 'phone', value: '+919876543210' }),
    [{ type: 'email', value: 'invalid' }],
    [{ type: 'email', value: 'owner@example.com\nBcc:visitor@example.com' }],
    [{ type: 'phone', value: '123' }],
    [{ type: 'custom', value: 'https://example.com' }],
    [{ type: 'website', value: 'javascript:alert(1)' }],
    [{ type: 'website', value: 'https://user:pass@example.com' }],
    [{ type: 'github', value: 'https://github.com/a' }, { type: 'github', value: 'https://github.com/b' }],
  ]) assert.throws(() => validateContactLinks(input));
});

test('private recipient is independent of public email, with legacy migration and explicit disabling', () => {
  const contactLinks = [{ type: 'email', value: 'public@example.com' }];
  assert.equal(resolveContactRecipient({ contactLinks }), 'public@example.com');
  assert.equal(resolveContactRecipient({ contactLinks, contactRecipientEmail: 'private@example.com' }), 'private@example.com');
  assert.equal(resolveContactRecipient({ contactLinks, contactRecipientEmail: '' }), '');
  assert.equal(validateRecipientEmail(' target@example.com '), 'target@example.com');
  assert.equal(validateRecipientEmail(''), '');
  assert.throws(() => validateRecipientEmail('one@example.com\nBcc:other@example.com'));
});

test('new platforms persist with their own type and label', () => {
  const types = ['leetcode', 'teams', 'discord', 'stackoverflow', 'codepen', 'behance', 'dribbble', 'medium'];
  const result = validateContactLinks(types.map(type => ({ type, value: 'https://example.com/profile', showInHero: true })));
  assert.deepEqual(result.map(item => item.type), types);
});

test('footer visibility is independent from hero and preserves existing links', () => {
  const links = validateContactLinks([
    { type: 'github', value: 'https://github.com/example', showInHero: true, showInFooter: false },
    { type: 'linkedin', value: 'https://linkedin.com/in/example', showInHero: false, showInFooter: true },
    { type: 'email', value: 'owner@example.com' },
  ]);
  assert.equal(links[0].showInFooter, false);
  assert.equal(links[0].showInHero, true);
  assert.equal(links[1].showInFooter, true);
  assert.equal(links[1].showInHero, false);
  assert.equal(links[2].showInFooter, true);
});

test('public profile hides the private recipient and exposes only form availability', async () => {
  const original = Hero.findOne;
  const response = { status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
  const data = { titles: ['Developer'], firstName: 'Test', lastName: 'Owner', aboutDesc: 'About me', contactLinks: [], contactRecipientEmail: 'private@example.com' };
  Hero.findOne = async () => ({ ...data, toObject: () => ({ ...data }) });
  try {
    await getHero({}, response);
    assert.equal(response.code, 200);
    assert.equal(response.body.data.contactFormEnabled, true);
    assert.equal(response.body.data.contactRecipientEmail, undefined);
    assert.equal(JSON.stringify(response.body).includes('private@example.com'), false);
    await updateHero({ body: { contactRecipientEmail: 'invalid-address' } }, response);
    assert.equal(response.code, 400);
  } finally { Hero.findOne = original; }
});
