import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, Mail, Save, Check, AlertTriangle, ArrowUpRight, LoaderCircle, Link2 } from 'lucide-react';
import { useProfile } from '../../context/ProfileContext';
import { useToast } from '../../context/ToastContext';
import api from '../../config/api';
import { CONTACT_OPTIONS, getContactLinks } from './contactLinks';
import ContactIcon from './ContactIcon';
import PlatformPicker from './PlatformPicker';
import styles from './ContactSettings.module.css';

export default function ContactSettings() {
  const { reloadProfile } = useProfile();
  const toast = useToast();
  const [links, setLinks] = useState([]);
  const [recipient, setRecipient] = useState('');
  const [saved, setSaved] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState('');
  const [mailConfigured, setMailConfigured] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const dialog = useRef(null);
  useEffect(() => {
    let mounted = true;
    api.get('/hero/contact-settings').then(response => {
      if (!mounted) return;
      const data = response.data.data;
      const items = data.contactLinks.map(item => ({ ...item, key: crypto.randomUUID() }));
      const email = data.contactRecipientEmail || '';
      setLinks(items); setRecipient(email);
      setSaved(JSON.stringify({ links: items, recipient: email }));
      setMailConfigured(data.emailConfigured);
    }).catch(() => { if (mounted) { setError('Could not load contact settings. Refresh this page to retry.'); setLoadFailed(true); } })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);
  useEffect(() => {
    if (!pendingDelete) { dialog.current?.close(); return; }
    dialog.current?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [pendingDelete]);

  const dirty = JSON.stringify({ links, recipient }) !== saved;
  const published = getContactLinks(links);
  const heroLinks = published.filter(link => link.showInHero);
  const footerLinks = published.filter(link => link.showInFooter !== false);
  const update = (key, patch) => setLinks(current => current.map(item => item.key === key ? { ...item, ...patch } : item));
  const save = async event => {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const response = await api.put('/hero', {
        contactRecipientEmail: recipient.trim(),
        contactLinks: links.map(({ type, value, label, showInHero, showInFooter }) => ({ type, value, label, showInHero, showInFooter })),
      });
      const items = response.data.data.contactLinks.map(item => ({ ...item, key: crypto.randomUUID() }));
      const email = response.data.data.contactRecipientEmail || '';
      setLinks(items); setRecipient(email); setSaved(JSON.stringify({ links: items, recipient: email }));
      await reloadProfile(); toast.success('Contact settings published across your portfolio.');
    } catch (err) {
      const message = err.response?.data?.message || 'Could not save contact settings. Please retry.';
      setError(message); toast.error(message);
    } finally { setSaving(false); }
  };

  return <section className={styles.panel}>
    <header className={styles.pageHeader}>
      <div><span className={styles.eyebrow}>PORTFOLIO / CONNECTIONS</span><h2>Contact & Socials<span>.</span></h2><p>Your public links, hero shortcuts and message delivery—all in one place.</p></div>
      <span className={styles.status} data-ready={mailConfigured === true}><i />{loading ? 'Loading settings' : mailConfigured ? 'Mail service configured' : 'Mail setup required'}</span>
    </header>
    {loading ? <p className={styles.loading}><LoaderCircle size={20} />Loading your contact settings…</p> : <form onSubmit={save}>
      <fieldset disabled={saving || loadFailed} className={styles.fieldset}>
        <div className={styles.workspace}>
          <div className={styles.editor}>
            <section className={styles.card} aria-labelledby="recipient-title">
              <div className={styles.sectionHeader}><span className={styles.sectionIcon}><Mail size={20} /></span><div><span className={styles.eyebrow}>01 / MESSAGE DELIVERY</span><h3 id="recipient-title">Where should messages arrive?</h3></div></div>
              <p className={styles.help}>Every message sent through your portfolio form will be delivered to this inbox.</p>
              <label className={styles.label} htmlFor="contact-recipient">Recipient email <span>PRIVATE</span></label>
              <input id="contact-recipient" className={styles.input} type="email" autoComplete="email" maxLength={254} value={recipient} placeholder="your-inbox@example.com" onChange={event => setRecipient(event.target.value)} />
              <p className={styles.hint}>This address is never shown publicly. Add a separate Email link below for visitors. Leave this empty to disable the message form.</p>
              <div className={styles.deliveryNote}><Check size={16} /><span>Messages use your server's sending account. Replies go directly to the visitor.</span></div>
              {mailConfigured === false && <p className={styles.warning}>Configure SMTP or Resend on the backend to enable delivery. Public links will still work.</p>}
            </section>
            <section className={styles.card} aria-labelledby="links-title">
              <div className={styles.sectionHeader}><span className={styles.sectionIcon}><Link2 size={20} /></span><div><span className={styles.eyebrow}>02 / PUBLIC PRESENCE</span><h3 id="links-title">Contact & social links</h3></div><span className={styles.count}>{published.length} active</span></div>
              <p className={styles.help}>Filled entries appear in Contact. Choose hero and footer visibility separately for each link.</p>
              <div className={styles.linkList}>
                {links.length === 0 && <div className={styles.empty}><Link2 size={27} /><h4>Your connections start here</h4><p>Add a phone number, social profile or website.</p></div>}
                {links.map((item, index) => <article className={styles.linkCard} key={item.key}>
                  <div className={styles.linkTop}><span className={styles.linkIndex}>{String(index + 1).padStart(2, '0')}</span><span className={styles.linkState}>{item.value.trim() ? 'Ready to publish' : 'Hidden until filled'}</span><button type="button" className={styles.remove} onClick={() => setPendingDelete(item)} aria-label={'Remove ' + item.type + ' entry'}><Trash2 size={16} /></button></div>
                  <div className={styles.rowFields}>
                    <div><span className={styles.label}>Platform</span><PlatformPicker value={item.type} unavailable={links.filter(link => link.key !== item.key).map(link => link.type)} onChange={type => update(item.key, { type, value: '', label: '' })} /></div>
                    <label className={styles.label}>{item.type === 'email' ? 'Public email address' : ['phone', 'whatsapp'].includes(item.type) ? 'Number with country code' : 'Profile / invite URL'}
                      <input className={styles.input} type={item.type === 'email' ? 'email' : ['phone', 'whatsapp'].includes(item.type) ? 'tel' : 'text'} value={item.value} maxLength={1000} placeholder={item.type === 'email' ? 'hello@example.com' : ['phone', 'whatsapp'].includes(item.type) ? '+91 9876543210' : item.type === 'leetcode' ? 'https://leetcode.com/u/username/' : item.type === 'teams' ? 'https://teams.microsoft.com/…' : 'https://…'} onChange={event => update(item.key, { value: event.target.value })} />
                    </label>
                  </div>
                  {item.type === 'custom' && <label className={styles.label}>Link label<input className={styles.input} value={item.label || ''} maxLength={50} required onChange={event => update(item.key, { label: event.target.value })} /></label>}
                  <label className={styles.toggle}><input type="checkbox" checked={Boolean(item.showInHero)} onChange={event => update(item.key, { showInHero: event.target.checked })} /><span className={styles.toggleTrack} /><span>Display in hero<small>Show this shortcut in the introduction</small></span></label>
                  <label className={styles.toggle}><input type="checkbox" checked={item.showInFooter !== false} onChange={event => update(item.key, { showInFooter: event.target.checked })} /><span className={styles.toggleTrack} /><span>Show in footer<small>Display this link and its icon in the footer</small></span></label>
                </article>)}
              </div>
              <button type="button" className={styles.addButton} disabled={links.length >= 20} onClick={() => setLinks(current => [...current, { key: crypto.randomUUID(), type: CONTACT_OPTIONS.find(([type]) => !current.some(link => link.type === type))?.[0] || 'custom', value: '', label: '', showInHero: false, showInFooter: false }])}><Plus size={18} />Add contact link<span>{links.length} / 20</span></button>
            </section>
          </div>
          <aside className={styles.preview}>
            <span className={styles.eyebrow}>LIVE PREVIEW</span><h3>Your public presence</h3><p className={styles.help}>A preview of your links after saving.</p>
            <div className={styles.previewTitle}>Contact links <span>{published.length}</span></div>
            {published.length ? published.map((link, index) => <div className={styles.previewLink} key={index}><ContactIcon type={link.type} size={18} /><span>{link.label}<small>{link.type === 'whatsapp' ? 'Open WhatsApp chat' : link.value}</small></span><ArrowUpRight size={14} /></div>) : <p className={styles.hint}>No public links yet.</p>}
            <div className={styles.previewTitle}>Hero shortcuts <span>{heroLinks.length}</span></div>
            <div className={styles.heroPreview}>{heroLinks.map((link, index) => <span key={index} title={link.label}><ContactIcon type={link.type} size={20} /></span>)}</div>
            {!heroLinks.length && <p className={styles.hint}>Enable “Display in hero” on a link to add it here.</p>}
            <div className={styles.previewTitle}>Footer links <span>{footerLinks.length}</span></div>
            <div className={styles.heroPreview}>{footerLinks.map((link, index) => <span key={index} title={link.label} aria-label={link.label}><ContactIcon type={link.type} size={20} /></span>)}</div>
            {!footerLinks.length && <p className={styles.hint}>Enable “Show in footer” on a link to add it here.</p>}
            <div className={styles.previewTitle}>Message form</div><p className={styles.hint}>{recipient.trim() ? 'Recipient set. ' + (mailConfigured ? 'Sending service configured.' : 'Mail service setup needed.') : 'Disabled — add a recipient email to enable it.'}</p>
          </aside>
        </div>
        <div className={styles.saveBar}><span><i />{dirty ? 'You have unpublished changes' : 'All changes saved'}</span><button type="submit" className={styles.saveButton} disabled={!dirty || saving}>{saving ? <LoaderCircle size={17} className={styles.spin} /> : <Save size={17} />}{saving ? 'Publishing…' : 'Save changes'}</button></div>
      </fieldset>
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </form>}
    <dialog ref={dialog} className={styles.confirm} aria-labelledby="remove-contact-title" aria-describedby="remove-contact-description" onCancel={event => { event.preventDefault(); setPendingDelete(null); }} onClick={event => { if (event.target === dialog.current) setPendingDelete(null); }}>
      <div className={styles.confirmInner}><span className={styles.confirmIcon}><AlertTriangle size={25} /></span><span className={styles.eyebrow}>REMOVE CONNECTION</span><h3 id="remove-contact-title">Remove this contact link?</h3><p id="remove-contact-description">{CONTACT_OPTIONS.find(([type]) => type === pendingDelete?.type)?.[1]} will be removed from this list. The public change takes effect when you save.</p><div className={styles.confirmActions}><button type="button" autoFocus onClick={() => setPendingDelete(null)}>Keep link</button><button type="button" className={styles.dangerButton} onClick={() => { setLinks(current => current.filter(link => link.key !== pendingDelete.key)); setPendingDelete(null); }}><Trash2 size={16} />Remove link</button></div></div>
    </dialog>
  </section>;
}
