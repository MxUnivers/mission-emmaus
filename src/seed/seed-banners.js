import 'dotenv/config';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { PageContent } from '../models/PageContent.js';
import { SUPPORTED_LANGS } from '../models/helpers/i18n.js';

// Ajoute uniquement les bannières absentes dans une collection déjà préparée.
try {
  if(!process.env.MONGO_URI || !process.env.EXPECTED_MONGO_DB)throw new Error('MONGO_URI et EXPECTED_MONGO_DB sont requis.');
  const {translations}=await import('../../../mission-emmaus-web/src/config/translations.js');
  await mongoose.connect(env.mongoUri,{autoCreate:false,autoIndex:false});
  if(mongoose.connection.name!==process.env.EXPECTED_MONGO_DB)throw new Error('Base inattendue.');
  const collections=await mongoose.connection.db.listCollections({name:PageContent.collection.name},{nameOnly:true}).toArray();
  if(!collections.length) throw new Error('La collection pagecontents doit déjà exister.');
  const localized=path=>Object.fromEntries(SUPPORTED_LANGS.map(lang=>[
    lang,path.split('.').reduce((value,key)=>value?.[key],translations[lang]) || ''
  ]));
  let inserted=0;
  for(const page of ['about','communities','programs','events','gallery','videos','contact']){
    const key=page+'.hero';
    const now=new Date();
    const result=await PageContent.updateOne({key},{$setOnInsert:{
      key,page,section:'hero',title:localized(['about','contact'].includes(page)?page+'.title':'sections.'+page),
      subtitle:localized(page+'.subtitle'),order:0,isPublished:true,createdAt:now,updatedAt:now
    }},{upsert:true,timestamps:false,runValidators:true,setDefaultsOnInsert:true});
    inserted+=result.upsertedCount;
  }
  console.log('Bannières ajoutées :',inserted);
}catch(error){console.error('Initialisation des bannières impossible :',error.message);process.exitCode=1;}
finally{await mongoose.disconnect();}
