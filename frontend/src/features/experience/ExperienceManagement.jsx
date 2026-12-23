import { useEffect, useRef, useState } from 'react';
import { BriefcaseBusiness, Plus, GripVertical, Pencil, Trash2, ArrowUp, ArrowDown, X, UploadCloud, LoaderCircle, AlertTriangle } from 'lucide-react';
import api from '../../config/api';
import { useToast } from '../../context/ToastContext';
import { experienceLimits, experienceWordCount } from './experience';
import styles from '../education/EducationManagement.module.css';
import localStyles from './ExperienceManagement.module.css';

const blank = { role: '', company: '', employmentType: '', location: '', startDate: '', endDate: '', current: false, statusLabel: '', summary: '', responsibilitiesText: '', technologiesText: '', logoUrl: '' };
const lines = value => value.split('\n').map(item => item.trim()).filter(Boolean);
const formatPeriod = item => [item.startDate, item.current ? 'Present' : item.endDate].filter(Boolean).join(' — ');

export default function ExperienceManagement() {
  const toast = useToast();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(blank);
  const [logo, setLogo] = useState(null);
  const [preview, setPreview] = useState('');
  const [removeLogo, setRemoveLogo] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleting, setDeleting] = useState(null);
  const [overId, setOverId] = useState(null);
  const draggedId = useRef(null);
  const editor = useRef(null);
  const confirmation = useRef(null);
  const busy = saving || reordering;
  const responsibilities = lines(draft.responsibilitiesText);
  const technologies = lines(draft.technologiesText);
  const summaryWords = experienceWordCount(draft.summary);
  const contentError = summaryWords > 35 ? 'Use at most 35 words in the description.'
    : responsibilities.length > 4 || responsibilities.some(value => value.length > 180) ? 'Use up to four contributions, each 180 characters or fewer.'
      : technologies.length > 8 || technologies.some(value => value.length > 32) ? 'Use up to eight technologies, each 32 characters or fewer.'
        : !draft.current && draft.startDate && draft.endDate && draft.endDate < draft.startDate ? 'End date cannot be earlier than start date.' : '';

  useEffect(() => {
    const controller = new AbortController();
    api.get('/experience', { signal: controller.signal }).then(response => setEntries(response.data.data))
      .catch(() => { if (!controller.signal.aborted) setError('Could not load your experience entries. Please retry.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!logo) { setPreview(''); return; }
    const url = URL.createObjectURL(logo); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logo]);
  useEffect(() => { if (editorOpen) editor.current?.showModal(); else editor.current?.close(); }, [editorOpen]);
  useEffect(() => { if (deleting) confirmation.current?.showModal(); else confirmation.current?.close(); }, [deleting]);
  useEffect(() => {
    if (!editorOpen && !deleting) return;
    const previous = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [editorOpen, deleting]);

  const load = async () => {
    setLoading(true); setError('');
    try { setEntries((await api.get('/experience')).data.data); }
    catch { setError('Could not load your experience entries. Please retry.'); }
    finally { setLoading(false); }
  };
  const openEditor = item => {
    setEditingId(item?._id || null);
    setDraft(item ? { ...item, responsibilitiesText: (item.responsibilities || []).join('\n'), technologiesText: (item.technologies || []).join('\n') } : { ...blank });
    setLogo(null); setRemoveLogo(false); setFormError(''); setEditorOpen(true);
  };
  const update = event => setDraft(current => ({ ...current, [event.target.name]: event.target.type === 'checkbox' ? event.target.checked : event.target.value }));
  const selectLogo = event => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) { setFormError('Choose a PNG, JPG or WEBP logo under 2 MB.'); return; }
    setLogo(file); setRemoveLogo(false); setFormError('');
  };
  const save = async event => {
    event.preventDefault();
    if (saving || contentError) return;
    setSaving(true); setFormError('');
    try {
      const payload = new FormData();
      for (const field of ['role', 'company', 'employmentType', 'location', 'startDate', 'endDate', 'statusLabel', 'summary']) payload.append(field, draft[field] || '');
      payload.append('current', String(draft.current));
      payload.append('responsibilities', JSON.stringify(responsibilities));
      payload.append('technologies', JSON.stringify(technologies));
      payload.append('removeLogo', String(removeLogo));
      if (logo) payload.append('logo', logo);
      const response = editingId ? await api.put('/experience/' + editingId, payload, { timeout: 120000 }) : await api.post('/experience', payload, { timeout: 120000 });
      setEntries(current => editingId ? current.map(item => item._id === editingId ? response.data.data : item) : [...current, response.data.data]);
      setEditorOpen(false); setLogo(null); toast.success(editingId ? 'Experience updated.' : 'Experience added to your timeline.');
    } catch (err) { setFormError(err.response?.data?.message || 'Could not save this experience. Please retry.'); }
    finally { setSaving(false); }
  };
  const move = async (sourceId, targetId) => {
    if (busy || sourceId === targetId) return;
    const from = entries.findIndex(item => item._id === sourceId), to = entries.findIndex(item => item._id === targetId);
    if (from < 0 || to < 0) return;
    const previous = entries; const next = [...entries]; const [item] = next.splice(from, 1); next.splice(to, 0, item);
    setEntries(next); setReordering(true); setError('');
    try { await api.put('/experience/reorder', { orderedIds: next.map(entry => entry._id) }); toast.success('Timeline order saved.'); }
    catch (err) { setEntries(previous); setError(err.response?.data?.message || 'Could not save ordering. Your previous order was restored.'); }
    finally { setReordering(false); }
  };
  const remove = async () => {
    if (!deleting || saving) return;
    setSaving(true);
    try { await api.delete('/experience/' + deleting._id); setEntries(current => current.filter(item => item._id !== deleting._id)); setDeleting(null); toast.success('Experience removed.'); }
    catch (err) { setError(err.response?.data?.message || 'Could not delete this experience.'); setDeleting(null); }
    finally { setSaving(false); }
  };

  return <section className={styles.panel}>
    <header className={styles.header}><div><span className={styles.eyebrow}>PROFESSIONAL ARCHIVE</span><h2>Your experience<span>.</span></h2><p>Each entry becomes a stop in your animated portfolio timeline.</p></div><button className={styles.primary} type="button" disabled={loading || busy || Boolean(error)} onClick={() => openEditor(null)}><Plus size={17} />Add experience</button></header>
    <div className={styles.notice}><BriefcaseBusiness size={22} /><div><strong>{entries.length} timeline {entries.length === 1 ? 'entry' : 'entries'}</strong><p>Drag to arrange your career timeline. Arrow buttons also work for keyboard and mobile. Changes save immediately.</p></div>{reordering && <LoaderCircle size={20} className={styles.spin} />}</div>
    {error && <div role="alert" className={styles.error}>{error}<button type="button" onClick={load} disabled={busy}>Refresh list</button></div>}
    {loading ? <p role="status" className={styles.empty}>Loading experience entries…</p> : <ol className={styles.list} aria-label="Experience timeline order" aria-busy={busy}>
      {entries.map((item, index) => <li key={item._id} className={[styles.entry, overId === item._id ? styles.dragOver : ''].join(' ')} onDragOver={event => { if (draggedId.current && !busy) { event.preventDefault(); setOverId(item._id); } }} onDrop={event => { event.preventDefault(); const source = draggedId.current; draggedId.current = null; setOverId(null); if (source) move(source, item._id); }}>
        <button type="button" className={styles.grip} disabled={busy} draggable={!busy} onDragStart={event => { draggedId.current = item._id; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', item._id); }} onDragEnd={() => { draggedId.current = null; setOverId(null); }} aria-label={'Drag ' + item.role + ' at ' + item.company + ' to reorder'}><GripVertical size={19} /></button>
        <span className={styles.number}>{String(index + 1).padStart(2, '0')}</span><span className={styles.logo}>{item.logoUrl ? <img src={item.logoUrl} alt="" /> : <BriefcaseBusiness size={22} />}</span>
        <div className={styles.entryCopy}><h3>{item.role}</h3><p>{item.company}</p><span>{[formatPeriod(item), item.employmentType, item.location].filter(Boolean).join(' · ')}</span></div>
        <div className={styles.entryActions}><button type="button" disabled={busy || index === 0} onClick={() => move(item._id, entries[index - 1]._id)} aria-label={'Move ' + item.role + ' earlier'}><ArrowUp size={16} /></button><button type="button" disabled={busy || index === entries.length - 1} onClick={() => move(item._id, entries[index + 1]._id)} aria-label={'Move ' + item.role + ' later'}><ArrowDown size={16} /></button><button type="button" disabled={busy} onClick={() => openEditor(item)} aria-label={'Edit ' + item.role + ' at ' + item.company}><Pencil size={16} /></button><button type="button" disabled={busy} onClick={() => setDeleting(item)} aria-label={'Delete ' + item.role + ' at ' + item.company}><Trash2 size={16} /></button></div>
      </li>)}
      {!entries.length && <li className={styles.empty}><BriefcaseBusiness size={34} /><h3>Your next career chapter starts here.</h3><p>Add your first experience. The timeline stays hidden while there are no entries.</p></li>}
    </ol>}
    <dialog ref={editor} className={styles.modal} aria-labelledby="experience-editor-title" onCancel={event => { event.preventDefault(); if (!saving) setEditorOpen(false); }}>
      <div className={styles.modalHeader}><div><span className={styles.eyebrow}>CAREER RECORD</span><h3 id="experience-editor-title">{editingId ? 'Edit experience' : 'Add experience'}</h3></div><button type="button" disabled={saving} onClick={() => setEditorOpen(false)} aria-label="Close experience editor"><X size={20} /></button></div>
      <form onSubmit={save}><fieldset disabled={saving} className={styles.fields}>
        <label>Job title *<input autoFocus name="role" value={draft.role} onChange={update} required maxLength={experienceLimits.role} placeholder="Software Engineer" /></label>
        <label>Company / organization *<input name="company" value={draft.company} onChange={update} required maxLength={experienceLimits.company} placeholder="Company name" /></label>
        <div className={styles.twoCols}><label>Employment type <small>Optional</small><input name="employmentType" value={draft.employmentType} onChange={update} maxLength={experienceLimits.employmentType} placeholder="Internship, Full-time…" /></label><label>Location <small>Optional</small><input name="location" value={draft.location} onChange={update} maxLength={experienceLimits.location} placeholder="Remote, Bhopal, India…" /></label></div>
        <div className={styles.twoCols}><label>Start date <small>Optional</small><input type="month" name="startDate" value={draft.startDate} onChange={update} /></label><label>End date <small>{draft.current ? 'Ongoing' : 'Optional'}</small><input type="month" name="endDate" value={draft.current ? '' : draft.endDate} onChange={update} disabled={draft.current} /></label></div>
        <label className={localStyles.currentRole}><input type="checkbox" name="current" checked={draft.current} onChange={update} /> I currently work here</label>
        <label>Timeline label <small>Optional · short chapter marker</small><input name="statusLabel" value={draft.statusLabel} onChange={update} maxLength={experienceLimits.statusLabel} placeholder="CURRENT ROLE" /></label>
        <label>Short description <small>Optional · 35 words / 240 characters maximum</small><textarea name="summary" rows={3} maxLength={240} value={draft.summary} onChange={update} placeholder="A concise overview of your role and impact." aria-invalid={summaryWords > 35} /><span className={summaryWords > 35 ? styles.invalidCount : styles.counter}>{summaryWords} / 35 words · {draft.summary.length} / 240 characters</span></label>
        <label>Key contributions <small>Optional · one per line, up to 4 · 180 characters each</small><textarea name="responsibilitiesText" rows={4} maxLength={723} value={draft.responsibilitiesText} onChange={update} placeholder={'Built responsive user interfaces\nImproved application performance'} /></label>
        <label>Technologies <small>Optional · one per line, up to 8 · 32 characters each</small><textarea name="technologiesText" rows={4} maxLength={263} value={draft.technologiesText} onChange={update} placeholder={'React\nNode.js\nMongoDB'} /></label>
        <div className={styles.logoEditor}><span className={styles.logo}>{preview || (!removeLogo && draft.logoUrl) ? <img src={preview || draft.logoUrl} alt="Company logo preview" /> : <BriefcaseBusiness size={26} />}</span><div><strong>Company logo <small>Optional</small></strong><p>PNG, JPG or WEBP · max 2 MB. Shown beside the company name.</p><label className={styles.upload}><UploadCloud size={16} />{preview || draft.logoUrl ? 'Change logo' : 'Choose logo'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={selectLogo} /></label>{(preview || (!removeLogo && draft.logoUrl)) && <button type="button" onClick={() => { setLogo(null); setRemoveLogo(true); }}>Remove logo</button>}</div></div>
        {(contentError || formError) && <p role="alert" className={styles.error}>{contentError || formError}</p>}
        <footer className={styles.modalActions}><button type="button" onClick={() => setEditorOpen(false)}>Cancel</button><button type="submit" className={styles.primary} disabled={Boolean(contentError)}>{saving ? <LoaderCircle size={17} className={styles.spin} /> : <BriefcaseBusiness size={17} />}{saving ? 'Saving…' : editingId ? 'Save changes' : 'Add to timeline'}</button></footer>
      </fieldset></form>
    </dialog>
    <dialog ref={confirmation} className={[styles.modal, styles.confirm].join(' ')} aria-labelledby="delete-experience-title" onCancel={event => { event.preventDefault(); if (!saving) setDeleting(null); }}><div className={styles.confirmContent}><AlertTriangle size={30} /><h3 id="delete-experience-title">Remove this experience?</h3><p>{deleting?.role} at {deleting?.company} will be removed from your timeline. This cannot be undone.</p><div className={styles.modalActions}><button type="button" autoFocus disabled={saving} onClick={() => setDeleting(null)}>Keep entry</button><button type="button" className={styles.primary} disabled={saving} onClick={remove}>{saving ? 'Removing…' : 'Remove entry'}</button></div></div></dialog>
  </section>;
}
