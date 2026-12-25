export const languages = [
  { code:'fr', name:'Français' },
  { code:'en', name:'English' },
  { code:'de', name:'Deutsch' },
  { code:'zh', name:'中文' },
  { code:'es', name:'Español' },
  { code:'it', name:'Italiano' },
  { code:'pt', name:'Português' }
];

export const languageName = code => languages.find(item=>item.code===code)?.name || code;
