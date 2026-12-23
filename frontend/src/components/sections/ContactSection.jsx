import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, LoaderCircle } from 'lucide-react';
import ContactIcon from '../../features/contact/ContactIcon';
import { sendContactMessage } from '../../services/contactService';
import { useToast } from '../../context/ToastContext';
import { useProfile } from '../../context/ProfileContext';
import styles from './ContactSection.module.css';

const EMPTY_FORM = { name: '', email: '', subject: '', message: '', website: '' };

export default function ContactSection({ sectionId }) {
  const toast = useToast();
  const { contactLinks, contactFormEnabled } = useProfile();
  const directLinks = contactLinks.filter(link => ['email', 'phone'].includes(link.type));
  const socialLinks = contactLinks.filter(link => !['email', 'phone'].includes(link.type));
  const canSend = contactFormEnabled;

  const [composing, setComposing] = useState(false);
  const composeRef = useRef(null);
  const [values, setValues] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');
  const requestRef = useRef(null);
  const formRef = useRef(null);

  useEffect(() => () => {
    requestRef.current?.abort();
    requestRef.current = null;
  }, []);

  useEffect(() => {
    if (composing) formRef.current?.elements.namedItem('name')?.focus({ preventScroll: true });
  }, [composing]);

  const update = event => {
    const { name, value } = event.target;
    setValues(current => ({ ...current, [name]: value }));
    setErrors(current => ({ ...current, [name]: undefined }));
    if (status !== 'sending') setStatus('idle');
  };

  const submit = async event => {
    event.preventDefault();
    if (!canSend || requestRef.current) return;

    const cleaned = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()]));
    const nextErrors = {};
    if (cleaned.name.length < 2) nextErrors.name = 'Enter at least 2 characters.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned.email)) nextErrors.email = 'Enter a valid reply email.';
    if (cleaned.subject.length < 2) nextErrors.subject = 'Add a short subject.';
    if (cleaned.message.length < 10) nextErrors.message = 'Use at least 10 characters.';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      formRef.current?.elements.namedItem(Object.keys(nextErrors)[0])?.focus();
      toast.error('Please correct the highlighted fields before sending.');
      return;
    }

    const controller = new AbortController();
    requestRef.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    setStatus('sending');

    try {
      await sendContactMessage(cleaned, controller.signal);
      if (requestRef.current !== controller) return;
      setStatus('sent');
      setValues(EMPTY_FORM);
      toast.success('Message sent successfully! I’ll reply to your email soon.');
    } catch (error) {
      if (requestRef.current !== controller) return;
      setStatus('error');
      const errMessage = error.name === 'AbortError'
        ? 'The request timed out; please try again or email me directly.'
        : error.message === 'Failed to fetch'
          ? 'Could not reach the mail service. Please email me directly.'
          : error.message;
      toast.error(errMessage);
    } finally {
      window.clearTimeout(timeout);
      if (requestRef.current === controller) requestRef.current = null;
    }
  };

  return (
    <section id={sectionId} className={styles.panel} data-composing={composing} aria-labelledby="contact-title">
      <div className={styles.introCol}>

        <h2 id="contact-title" className={styles.title}>
          {composing ? 'Your message' : <>Let’s <em>talk.</em></>}
        </h2>
        {!composing && <>
        <p className={styles.description}>
          Have a project in mind or a role to discuss? I’d love to hear from you.
        </p>

        {directLinks.length > 0 && (
          <address className={styles.directList}>
            {directLinks.map(link => (
              <a
                key={link.type}
                href={link.href}
                target={link.external ? '_blank' : undefined}
                rel={link.external ? 'noopener noreferrer' : undefined}
                className={styles.directCard}
              >
                <span>
                  <span className={styles.directLabel}>{link.label}</span>
                  <span className={styles.directValue}>{link.value}</span>
                </span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            ))}
          </address>
        )}

        {socialLinks.length > 0 && (
          <div className={styles.socialStrip} aria-label="Social profiles">
            {socialLinks.map(link => (
              <a
                key={link.type + link.value}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={link.label}
                title={link.label}
                className={styles.socialBtn}
              >
                <ContactIcon type={link.type} size={16} />
              </a>
            ))}
          </div>
        )}
        {canSend && (
          <button ref={composeRef} type="button" className={styles.composeBtn} onClick={() => setComposing(true)}>
            Write a message <ArrowUpRight size={17} />
          </button>
        )}
        </>}
      </div>

      {composing && <form ref={formRef} className={styles.form} noValidate onSubmit={submit} aria-busy={status === 'sending'}>
        <div className={styles.formHeader}>
          <button type="button" className={styles.backBtn} onClick={() => {
            setComposing(false);
            requestAnimationFrame(() => composeRef.current?.focus({ preventScroll: true }));
          }}>← Contact details</button>
        </div>

        <fieldset disabled={status === 'sending' || !canSend} className={styles.fields}>
          <legend className={styles.srOnly}>Contact form</legend>

          <div className={styles.honeypot} aria-hidden="true">
            <label htmlFor="contact-website">Leave empty</label>
            <input
              id="contact-website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={values.website}
              onChange={update}
            />
          </div>

          <div className={styles.splitRow}>
            <div className={styles.field}>
              <label htmlFor="contact-name">Your name</label>
              <input
                id="contact-name"
                name="name"
                type="text"
                autoComplete="name"
                maxLength={100}
                placeholder="How should I address you?"
                value={values.name}
                onChange={update}
                required
                aria-invalid={Boolean(errors.name)}
              />
              {errors.name && <span className={styles.fieldError}>{errors.name}</span>}
            </div>

            <div className={styles.field}>
              <label htmlFor="contact-email">Email</label>
              <input
                id="contact-email"
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
                placeholder="you@company.com"
                value={values.email}
                onChange={update}
                required
                aria-invalid={Boolean(errors.email)}
              />
              {errors.email && <span className={styles.fieldError}>{errors.email}</span>}
            </div>
          </div>

          <div className={styles.field}>
            <label htmlFor="contact-subject">Subject</label>
            <input
              id="contact-subject"
              name="subject"
              type="text"
              maxLength={100}
              placeholder="A project, opportunity, or just hello"
              value={values.subject}
              onChange={update}
              required
              aria-invalid={Boolean(errors.subject)}
            />
            {errors.subject && <span className={styles.fieldError}>{errors.subject}</span>}
          </div>

          <div className={styles.field}>
            <div className={styles.msgHeader}>
              <label htmlFor="contact-message">Message</label>
              <span className={styles.charCount}>{values.message.length}/2000</span>
            </div>
            <textarea
              id="contact-message"
              name="message"
              rows={3}
              maxLength={2000}
              placeholder="Tell me what you have in mind…"
              value={values.message}
              onChange={update}
              required
              aria-invalid={Boolean(errors.message)}
            />
            {errors.message && <span className={styles.fieldError}>{errors.message}</span>}
          </div>

          <button type="submit" className={styles.submitBtn}>
            {status === 'sending' ? (
              <>
                <LoaderCircle size={15} className={styles.spin} aria-hidden="true" />
                <span>Sending…</span>
              </>
            ) : status === 'sent' ? (
              <>
                <Check size={15} aria-hidden="true" />
                <span>Message Sent</span>
              </>
            ) : (
              <>
                <span>Send Message</span>
                <ArrowRight size={15} aria-hidden="true" />
              </>
            )}
          </button>
        </fieldset>
      </form>}
    </section>
  );
}
