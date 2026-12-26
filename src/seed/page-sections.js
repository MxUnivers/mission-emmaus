import { SUPPORTED_LANGS } from '../models/helpers/i18n.js';

// Texte proposé pour validation dans l’administration.
const faceText={
  fr:'Un espace d’échange pour poser vos questions, partager vos réflexions et dialoguer avec la communauté.',
  en:'A space to ask questions, share reflections and talk with the community.',
  de:'Ein Raum, um Fragen zu stellen, Gedanken zu teilen und mit der Gemeinschaft ins Gespräch zu kommen.',
  zh:'这里可以提出问题、分享想法，并与社区交流。',
  es:'Un espacio para hacer preguntas, compartir reflexiones y conversar con la comunidad.',
  it:'Uno spazio per fare domande, condividere riflessioni e dialogare con la comunità.',
  pt:'Um espaço para fazer perguntas, compartilhar reflexões e conversar com a comunidade.'
};

// Les textes déjà configurés restent inchangés.
export async function insertMissingPageSections(PageContent,Translation){
  const now=new Date();
  const section={key:'about.face-to-face',page:'about',section:'face-to-face',order:15,
    title:{fr:'Face-à-face',en:'Face to face',de:'Im Gespräch',zh:'面对面',es:'Cara a cara',it:'A tu per tu',pt:'Cara a cara'},
    content:faceText,isPublished:false,createdAt:now,updatedAt:now};
  const result=await PageContent.updateOne({key:section.key},{$setOnInsert:section},
    {upsert:true,timestamps:false,runValidators:true,setDefaultsOnInsert:true});
  // Complète uniquement un ancien brouillon de ce seed, encore intact et sans texte.
  const empty=Object.fromEntries(SUPPORTED_LANGS.map(lang=>['content.'+lang,{$in:[null,'']}]));
  const completed=await PageContent.updateOne({key:section.key,isPublished:false,'title.fr':section.title.fr,
    $expr:{$eq:['$createdAt','$updatedAt']},...empty},{$set:{content:faceText,updatedAt:now}},{timestamps:false});
  let inserted=result.upsertedCount+completed.modifiedCount;
  if(!Translation)return inserted;
  const rows=await Translation.find({$or:[
    {namespace:'communities',key:{$in:['notFound','notFoundDesc']}},
    {namespace:'common',key:'contactUs'},{namespace:'contact',key:'map'}
  ]}).select('namespace key values').lean();
  const values=new Map(rows.map(r=>[r.namespace+'.'+r.key,r.values]));
  const title=values.get('communities.notFound'),content=values.get('communities.notFoundDesc');
  const ctaLabel=values.get('common.contactUs'),map=values.get('contact.map');
  const sections=[];
  if(title?.fr && content?.fr && ctaLabel?.fr)sections.push({key:'communities.cta',page:'communities',section:'cta',
    title,content,ctaLabel,ctaLink:'/contact',order:20,isPublished:true});
  if(map?.fr)sections.push({key:'contact.map',page:'contact',section:'map',title:map,order:20,isPublished:true});
  for(const block of sections){
    const write=await PageContent.updateOne({key:block.key},{$setOnInsert:{...block,createdAt:now,updatedAt:now}},
      {upsert:true,timestamps:false,runValidators:true,setDefaultsOnInsert:true});
    inserted+=write.upsertedCount;
  }
  return inserted;
}
