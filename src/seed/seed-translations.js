import 'dotenv/config';
import mongoose from 'mongoose';
import { Translation } from '../models/Translation.js';
import { insertMissingTranslations } from './translation-data.js';
import { translations } from '../../../mission-emmaus-web/src/config/translations.js';

try{
  if(!process.env.MONGO_URI)throw new Error('MONGO_URI absent.');
  const option=process.argv.slice(2).find(arg=>arg.startsWith('--namespace='));
  const namespace=option?.slice('--namespace='.length);
  if(process.argv.slice(2).some(arg=>arg!==option) || (option && (!namespace || !Object.values(translations).every(v=>Object.hasOwn(v,namespace)))))
    throw new Error('Espace de traduction invalide.');
  const selected=namespace?Object.fromEntries(Object.entries(translations).map(([lang,values])=>[lang,{[namespace]:values[namespace]}])):translations;
  await mongoose.connect(process.env.MONGO_URI,{autoCreate:false,autoIndex:false,serverSelectionTimeoutMS:15000});
  if(process.env.EXPECTED_MONGO_DB && mongoose.connection.name!==process.env.EXPECTED_MONGO_DB)
    throw new Error('La base connectée ne correspond pas à EXPECTED_MONGO_DB.');
  const exists=await mongoose.connection.db.listCollections({name:Translation.collection.name},{nameOnly:true}).hasNext();
  if(!exists)throw new Error('La collection translations doit déjà exister.');
  console.log('Traductions ajoutées :',await insertMissingTranslations(Translation,selected));
}catch(error){
  console.error('Initialisation des traductions impossible : '+error.name);
  process.exitCode=1;
}finally{await mongoose.disconnect();}
