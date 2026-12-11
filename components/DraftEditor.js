'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { createPortal } from 'react-dom';
import { useEditor, EditorContent } from '@tiptap/react';
import { Extension } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import { TextStyle, Color, FontFamily } from '@tiptap/extension-text-style';
import { TableKit } from '@tiptap/extension-table';

// Per-paragraph direction for LSD / Arabic (rtl) next to English (ltr).
const Direction = Extension.create({
  name: 'direction',
  addGlobalAttributes() {
    return [{
      types: ['paragraph', 'heading', 'listItem', 'tableCell', 'tableHeader', 'blockquote'],
      attributes: { dir: { default: null, parseHTML: (el) => el.getAttribute('dir'), renderHTML: (a) => (a.dir ? { dir: a.dir } : {}) } },
    }];
  },
  addCommands() {
    return {
      setDir: (dir) => ({ commands }) => {
        const a = commands.updateAttributes('paragraph', { dir });
        const b = commands.updateAttributes('heading', { dir });
        return a || b;
      },
    };
  },
});

const FONTS = [['', 'Default'], ['Kanz-al-Marjaan, Noto Naskh Arabic', 'Kanz-al-Marjaan'], ['Noto Naskh Arabic', 'Naskh'], ['Times New Roman', 'Times New Roman']];
const COLOURS = [['#000000', 'Black'], ['#e31e24', 'DA red'], ['#197d41', 'DA green'], ['#7030a0', 'Purple']];

export default function DraftEditor({ docId, initialHtml, initialSubject, save }) {
  const [subject, setSubject] = useState(initialSubject || '');
  const [state, setState] = useState('saved');
  const [, start] = useTransition();
  const timer = useRef(null);
  const latest = useRef({ subject: initialSubject || '', html: initialHtml || '' });
  const [slot, setSlot] = useState(null);
  useEffect(() => { setSlot(document.getElementById('editor-slot')); }, []);

  const queue = () => {
    setState('unsaved');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setState('saving');
      start(async () => {
        const r = await save(docId, { subject: latest.current.subject, bodyHtml: latest.current.html });
        setState(r?.error ? 'error' : 'saved');
      });
    }, 1200);
  };

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit, TextStyle, Color, FontFamily, TextAlign.configure({ types: ['heading', 'paragraph'] }), TableKit.configure({ table: { resizable: false } }), Direction],
    content: initialHtml || '<p></p>',
    editorProps: { attributes: { class: 'bd', dir: 'auto', spellcheck: 'true', 'aria-label': 'Document text' } },
    onUpdate: ({ editor }) => { latest.current.html = editor.getHTML(); queue(); },
  });

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    const warn = (e) => { if (state === 'unsaved' || state === 'saving') { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [state]);

  if (!editor) return null;
  const B = (label, title, run, active) => (
    <button type="button" title={title} aria-label={title} aria-pressed={active ? 'true' : 'false'} onMouseDown={(e) => e.preventDefault()} onClick={run}>{label}</button>
  );
  const ch = () => editor.chain().focus();

  return (
    <div className="no-print">
      <label className="f" style={{ marginBottom: 10 }}>Subject (prints in the box at top left)
        <input dir="auto" value={subject} onChange={(e) => { setSubject(e.target.value); latest.current.subject = e.target.value; const nb = document.getElementById('namebox-subject'); if (nb) nb.textContent = e.target.value || '…'; queue(); }} />
      </label>
      <div className="tbar" role="toolbar" aria-label="Formatting">
        {B('↶', 'Undo', () => ch().undo().run())}
        {B('↷', 'Redo', () => ch().redo().run())}
        <span className="sep" />
        <select aria-label="Font" onChange={(e) => (e.target.value ? ch().setFontFamily(e.target.value).run() : ch().unsetFontFamily().run())}>
          {FONTS.map(([v, l]) => <option key={l} value={v}>{l}</option>)}
        </select>
        <select aria-label="Paragraph style" onChange={(e) => { const v = e.target.value; v === 'p' ? ch().setParagraph().run() : ch().toggleHeading({ level: Number(v) }).run(); }}>
          <option value="p">Normal</option><option value="2">Heading</option><option value="3">Subheading</option>
        </select>
        <span className="sep" />
        {B(<b>B</b>, 'Bold', () => ch().toggleBold().run(), editor.isActive('bold'))}
        {B(<i>I</i>, 'Italic', () => ch().toggleItalic().run(), editor.isActive('italic'))}
        {B(<u>U</u>, 'Underline', () => ch().toggleUnderline().run(), editor.isActive('underline'))}
        {B(<s>S</s>, 'Strikethrough', () => ch().toggleStrike().run(), editor.isActive('strike'))}
        <span className="sep" />
        {COLOURS.map(([c, l]) => B(<span className="sw" style={{ background: c }} />, `${l} text`, () => ch().setColor(c).run()))}
        <span className="sep" />
        {B('⇥', 'Align right', () => ch().setTextAlign('right').run(), editor.isActive({ textAlign: 'right' }))}
        {B('≡', 'Centre', () => ch().setTextAlign('center').run(), editor.isActive({ textAlign: 'center' }))}
        {B('⇤', 'Align left', () => ch().setTextAlign('left').run(), editor.isActive({ textAlign: 'left' }))}
        {B('☰', 'Justify', () => ch().setTextAlign('justify').run(), editor.isActive({ textAlign: 'justify' }))}
        {B('ع', 'Right-to-left paragraph', () => ch().setDir('rtl').setTextAlign('right').run())}
        {B('A', 'Left-to-right paragraph', () => ch().setDir('ltr').setTextAlign('left').run())}
        <span className="sep" />
        {B('•', 'Bullets', () => ch().toggleBulletList().run(), editor.isActive('bulletList'))}
        {B('1.', 'Numbering', () => ch().toggleOrderedList().run(), editor.isActive('orderedList'))}
        {B('▦', 'Insert table', () => ch().insertTable({ rows: 3, cols: 3, withHeaderRow: false }).run())}
        {B('―', 'Line', () => ch().setHorizontalRule().run())}
        {B('⌫', 'Clear formatting', () => ch().unsetAllMarks().clearNodes().run())}
        <span className="saved" aria-live="polite">{state === 'saved' ? 'Saved' : state === 'saving' ? 'Saving…' : state === 'error' ? "Couldn't save. Check your connection." : 'Unsaved changes'}</span>
      </div>
      {slot ? createPortal(<div className="editing"><EditorContent editor={editor} /></div>, slot) : null}
    </div>
  );
}
