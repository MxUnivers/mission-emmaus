import LanguageFlag from './LanguageFlag';
import { languageName } from '../lib/languages';

export default function LanguageTabs({ codes, value, onChange }) {
  return <div className="flex flex-wrap gap-2" aria-label="Langues">
    {codes.map(code=><button key={code} type="button" title={languageName(code)} aria-pressed={value===code}
      className={'inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 '+(value===code?'bg-amber-200':'bg-white')}
      onClick={()=>onChange(code)}><LanguageFlag code={code}/>{code.toUpperCase()}</button>)}
  </div>;
}
