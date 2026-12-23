import { useEffect, useRef, useState } from 'react';
import { GraduationCap, Plus, GripVertical, Pencil, Trash2, ArrowUp, ArrowDown, X, UploadCloud, BookOpen, LoaderCircle, AlertTriangle } from 'lucide-react';
import api from '../../config/api';
import { useToast } from '../../context/ToastContext';
import { educationLimits, wordCount } from './education';
import styles from './EducationManagement.module.css';

const emptyEntry = { institution: '', degree: '', fieldOfStudy: '', startYear: '', endYear: '', status: 'Completed', summary: '', subjects: '', logoUrl: '' };

export default function EducationManagement() {
  const toast = useToast();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(emptyEntry);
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

  const load = async () => {
    setLoading(true); setError('');
    try { const response = await api.get('/education'); setEntries(response.data.data); }
    catch { setError('Could not load your education entries. Please retry.'); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    const controller = new AbortController();
    api.get('/education', { signal: controller.signal }).then(response => setEntries(response.data.data))
      .catch(() => { if (!controller.signal.aborted) setError('Could not load your education entries. Please retry.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!logo) { setPreview(''); return; }
    const url = URL.createObjectURL(logo); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logo]);
  useEffect(() => {
    if (editorOpen) editor.current?.showModal(); else editor.current?.close();
  }, [editorOpen]);
  useEffect(() => {
    if (deleting) confirmation.current?.showModal(); else confirmation.current?.close();
  }, [deleting]);
  useEffect(() => {
    if (!editorOpen && !deleting) return;
    const previous = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [editorOpen, deleting]);

  const openEditor = item => {
    setEditingId(item?._id || null);
    setDraft(item ? { ...item, subjects: (item.highlights || []).join('\n') } : { ...emptyEntry });
    setLogo(null); setRemoveLogo(false); setFormError(''); setEditorOpen(true);
  };
  const update = event => setDraft(current => ({ ...current, [event.target.name]: event.target.value }));
  const subjects = draft.subjects.split('\n').map(value => value.trim()).filter(Boolean);
  const descriptionWords = wordCount(draft.summary);
  const contentError = descriptionWords > 35 ? 'Use at most 35 words in your description.' : subjects.length > 4 || subjects.some(value => value.length > 32) ? 'Use up to 4 subjects, each 32 characters or fewer.' : '';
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
      for (const field of ['institution', 'degree', 'fieldOfStudy', 'startYear', 'endYear', 'status', 'summary']) payload.append(field, draft[field] || '');
      payload.append('highlights', JSON.stringify(subjects));
      payload.append('removeLogo', String(removeLogo));
      if (logo) payload.append('logo', logo);
      const response = editingId
        ? await api.put('/education/' + editingId, payload, { timeout: 120000 })
        : await api.post('/education', payload, { timeout: 120000 });
      setEntries(current => editingId ? current.map(item => item._id === editingId ? response.data.data : item) : [...current, response.data.data]);
      setEditorOpen(false); setLogo(null);
      toast.success(editingId ? 'Education page updated.' : 'Education added to your book.');
    } catch (err) { setFormError(err.response?.data?.message || 'Could not save this entry. Please retry.'); }
    finally { setSaving(false); }
  };
  const move = async (sourceId, targetId) => {
    if (busy || sourceId === targetId) return;
    const from = entries.findIndex(item => item._id === sourceId), to = entries.findIndex(item => item._id === targetId);
    if (from < 0 || to < 0) return;
    const previous = entries;
    const reordered = [...entries]; const [item] = reordered.splice(from, 1); reordered.splice(to, 0, item);
    setEntries(reordered); setReordering(true); setError('');
    try { await api.put('/education/reorder', { orderedIds: reordered.map(entry => entry._id) }); toast.success('Book page order saved.'); }
    catch (err) { setEntries(previous); setError(err.response?.data?.message || 'Could not save ordering. Your previous order was restored.'); }
    finally { setReordering(false); }
  };
  const remove = async () => {
    if (!deleting || saving) return;
    setSaving(true);
    try { await api.delete('/education/' + deleting._id); setEntries(current => current.filter(item => item._id !== deleting._id)); setDeleting(null); toast.success('Education page removed.'); }
    catch (err) { setError(err.response?.data?.message || 'Could not delete this education entry.'); setDeleting(null); }
    finally { setSaving(false); }
  };

  return <section className={styles.panel}>
    <header className={styles.header}><div><span className={styles.eyebrow}>ACADEMIC ARCHIVE</span><h2>Your education<span>.</span></h2><p>Each record becomes a two-page spread in your portfolio book.</p></div><button className={styles.primary} type="button" disabled={loading || busy || Boolean(error)} onClick={() => openEditor(null)}><Plus size={17} />Add education</button></header>
    <div className={styles.notice}><BookOpen size={22} /><div><strong>{entries.length} education {entries.length === 1 ? 'chapter' : 'chapters'}</strong><p>Drag the handle to arrange book pages. On mobile or keyboard, use the arrow buttons. Changes are saved immediately.</p></div>{reordering && <LoaderCircle size={20} className={styles.spin} />}</div>
    {error && <div role="alert" className={styles.error}>{error}<button type="button" onClick={load} disabled={busy}>Refresh list</button></div>}
    {loading ? <p role="status" className={styles.empty}>Loading academic records…</p> : <ol className={styles.list} aria-label="Education page order" aria-busy={busy}>
      {entries.map((item, index) => <li key={item._id} className={[styles.entry, overId === item._id ? styles.dragOver : ''].join(' ')} onDragOver={event => { if (draggedId.current && !busy) { event.preventDefault(); setOverId(item._id); } }} onDrop={event => { event.preventDefault(); const source = draggedId.current; draggedId.current = null; setOverId(null); if (source) move(source, item._id); }}>
        <button type="button" className={styles.grip} disabled={busy} draggable={!busy} onDragStart={event => { draggedId.current = item._id; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', item._id); }} onDragEnd={() => { draggedId.current = null; setOverId(null); }} aria-label={'Drag ' + item.institution + ' to reorder'}><GripVertical size={19} /></button>
        <span className={styles.number}>{String(index + 1).padStart(2, '0')}</span>
        <span className={styles.logo}>{item.logoUrl ? <img src={item.logoUrl} alt="" /> : <GraduationCap size={24} />}</span>
        <div className={styles.entryCopy}><h3>{item.institution}</h3><p>{item.degree}</p><span>{[item.status, item.startYear && (item.startYear + (item.endYear ? ' – ' + item.endYear : item.status === 'In progress' ? ' – Present' : '')) || item.endYear, item.fieldOfStudy].filter(Boolean).join(' · ')}</span></div>
        <div className={styles.entryActions}><button type="button" disabled={busy || index === 0} onClick={() => move(item._id, entries[index - 1]._id)} aria-label={'Move ' + item.institution + ' earlier'}><ArrowUp size={16} /></button><button type="button" disabled={busy || index === entries.length - 1} onClick={() => move(item._id, entries[index + 1]._id)} aria-label={'Move ' + item.institution + ' later'}><ArrowDown size={16} /></button><button type="button" disabled={busy} onClick={() => openEditor(item)} aria-label={'Edit ' + item.institution}><Pencil size={16} /></button><button type="button" disabled={busy} onClick={() => setDeleting(item)} aria-label={'Delete ' + item.institution}><Trash2 size={16} /></button></div>
      </li>)}
      {!entries.length && <li className={styles.empty}><GraduationCap size={34} /><h3>Your next chapter starts here.</h3><p>Add your first education entry. The section stays hidden while the book is empty.</p></li>}
    </ol>}
    <dialog ref={editor} className={styles.modal} aria-labelledby="education-editor-title" onCancel={event => { event.preventDefault(); if (!saving) setEditorOpen(false); }}>
      <div className={styles.modalHeader}><div><span className={styles.eyebrow}>ACADEMIC RECORD</span><h3 id="education-editor-title">{editingId ? 'Edit education' : 'Add a new chapter'}</h3></div><button type="button" disabled={saving} onClick={() => setEditorOpen(false)} aria-label="Close education editor"><X size={20} /></button></div>
      <form onSubmit={save}><fieldset disabled={saving} className={styles.fields}>
        <label>Institute name *<input autoFocus name="institution" value={draft.institution} onChange={update} required maxLength={educationLimits.institution} placeholder="University, college or school" /></label>
        <label>What did you study? / Qualification *<input name="degree" value={draft.degree} onChange={update} required maxLength={educationLimits.degree} placeholder="B.Tech in Computer Science" /></label>
        <label>Area of study <small>Optional</small><input name="fieldOfStudy" value={draft.fieldOfStudy} onChange={update} maxLength={educationLimits.fieldOfStudy} placeholder="Computer Science & Engineering" /></label>
        <fieldset className={styles.statusOptions}><legend>Completion status</legend>{['Completed', 'In progress', 'Planned'].map(status => <label key={status}><input type="radio" name="status" value={status} checked={draft.status === status} onChange={update} />{status}</label>)}</fieldset>
        <div className={styles.twoCols}><label>Start year <small>Optional</small><input name="startYear" type="number" min="1900" max="2199" value={draft.startYear} onChange={update} placeholder="2021" /></label><label>{draft.status === 'In progress' ? 'Expected completion year' : 'Completion year'} <small>Optional</small><input name="endYear" type="number" min={draft.startYear || '1900'} max="2199" value={draft.endYear} onChange={update} placeholder="2025" /></label></div>
        <label>Short description <small>Optional · 35 words / 240 characters maximum</small><textarea name="summary" rows={3} maxLength={240} value={draft.summary} onChange={update} placeholder="A brief summary of your studies, learning or achievements." aria-invalid={descriptionWords > 35} /><span className={descriptionWords > 35 ? styles.invalidCount : styles.counter}>{descriptionWords} / 35 words · {draft.summary.length} / 240 characters</span></label>
        <label>Key subjects <small>Optional · one per line, up to 4 subjects · 32 characters each</small><textarea name="subjects" rows={4} maxLength={135} value={draft.subjects} onChange={update} placeholder={'Data Structures & Algorithms\nDatabase Systems\nWeb Technologies'} /></label>
        <div className={styles.logoEditor}><span className={styles.logo}>{preview || (!removeLogo && draft.logoUrl) ? <img src={preview || draft.logoUrl} alt="Institute logo preview" /> : <GraduationCap size={28} />}</span><div><strong>Institute logo <small>Optional</small></strong><p>PNG, JPG or WEBP · max 2 MB. Shown before the institute name.</p><label className={styles.upload}><UploadCloud size={16} />{preview || draft.logoUrl ? 'Change logo' : 'Choose logo'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={selectLogo} /></label>{(preview || (!removeLogo && draft.logoUrl)) && <button type="button" onClick={() => { setLogo(null); setRemoveLogo(true); }}>Remove logo</button>}</div></div>
        {(contentError || formError) && <p role="alert" className={styles.error}>{contentError || formError}</p>}
        <footer className={styles.modalActions}><button type="button" onClick={() => setEditorOpen(false)}>Cancel</button><button type="submit" className={styles.primary} disabled={Boolean(contentError)}>{saving ? <LoaderCircle size={17} className={styles.spin} /> : <BookOpen size={17} />}{saving ? 'Saving…' : editingId ? 'Save changes' : 'Add to book'}</button></footer>
      </fieldset></form>
    </dialog>
    <dialog ref={confirmation} className={[styles.modal, styles.confirm].join(' ')} aria-labelledby="delete-education-title" onCancel={event => { event.preventDefault(); if (!saving) setDeleting(null); }}><div className={styles.confirmContent}><AlertTriangle size={30} /><h3 id="delete-education-title">Remove this education?</h3><p>{deleting?.institution} and its associated book spread will be removed. This cannot be undone.</p><div className={styles.modalActions}><button type="button" autoFocus disabled={saving} onClick={() => setDeleting(null)}>Keep entry</button><button type="button" className={styles.primary} disabled={saving} onClick={remove}>{saving ? 'Removing…' : 'Remove entry'}</button></div></div></dialog>
  </section>;
}
