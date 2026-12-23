import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { CONTACT_OPTIONS } from './contactLinks';
import ContactIcon from './ContactIcon';
import styles from './ContactSettings.module.css';

export default function PlatformPicker({ value, onChange, unavailable = [] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const root = useRef(null), trigger = useRef(null), search = useRef(null);
  const id = useId();
  const options = CONTACT_OPTIONS.filter(([type, label]) => label.toLowerCase().includes(query.toLowerCase()) && (type === value || type === 'custom' || !unavailable.includes(type)));
  useEffect(() => {
    if (!open) return;
    search.current?.focus();
    const outside = event => { if (!root.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  const keyboard = event => {
    if (!open && ['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); setQuery(''); setOpen(true); return; }
    if (event.key === 'Escape') { event.preventDefault(); setOpen(false); trigger.current?.focus(); }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const buttons = [...root.current.querySelectorAll('[role="option"]')];
      const index = buttons.indexOf(document.activeElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
    }
  };
  return <div className={styles.picker} ref={root} onKeyDown={keyboard} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <button ref={trigger} type="button" className={styles.pickerTrigger} aria-label="Select contact platform" aria-expanded={open} aria-controls={id} onClick={() => { setOpen(current => !current); setQuery(''); }}>
      <ContactIcon type={value} size={19} /><span>{CONTACT_OPTIONS.find(([type]) => type === value)?.[1] || 'Choose platform'}</span><ChevronDown size={15} />
    </button>
    {open && <div className={styles.pickerMenu}>
      <div className={styles.search}><Search size={16} /><input ref={search} value={query} onChange={event => setQuery(event.target.value)} placeholder="Search platforms…" aria-label="Search platforms" /></div>
      <div id={id} role="listbox" aria-label="Contact platforms" className={styles.pickerOptions}>
        {options.map(([type, label]) => <button type="button" role="option" aria-selected={type === value} tabIndex={-1} key={type} onClick={() => { onChange(type); setOpen(false); trigger.current?.focus(); }}><ContactIcon type={type} size={19} /><span>{label}</span>{type === value && <Check size={15} />}</button>)}
        {options.length === 0 && <p>No matching platforms</p>}
      </div>
    </div>}
  </div>;
}
