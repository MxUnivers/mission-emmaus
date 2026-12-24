import { useRef } from 'react';

export default function RichTextEditor({value,onChange,placeholder='Écrivez votre contenu…'}){
  const editor=useRef(null);
  return <textarea ref={editor} className="border rounded p-3 w-full min-h-32" value={value || ''}
    placeholder={placeholder} onChange={e=>onChange(e.target.value)}/>;
}
