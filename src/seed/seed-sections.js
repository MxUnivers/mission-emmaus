import 'dotenv/config';
import mongoose from 'mongoose';
import { PageContent } from '../models/PageContent.js';
import { Translation } from '../models/Translation.js';
import { insertMissingPageSections } from './page-sections.js';

try{
  if(!process.env.MONGO_URI || !process.env.EXPECTED_MONGO_DB)throw new Error('MONGO_URI et EXPECTED_MONGO_DB sont requis.');
  await mongoose.connect(process.env.MONGO_URI,{autoCreate:false,autoIndex:false,serverSelectionTimeoutMS:15000});
  if(mongoose.connection.name!==process.env.EXPECTED_MONGO_DB)throw new Error('Base inattendue.');
  if(!await mongoose.connection.db.listCollections({name:PageContent.collection.name},{nameOnly:true}).hasNext())
    throw new Error('La collection pagecontents doit déjà exister.');
  console.log('Sections ajoutées ou complétées :',await insertMissingPageSections(PageContent,Translation));
}catch(error){console.error('Initialisation des sections impossible :',error.name);process.exitCode=1;}
finally{await mongoose.disconnect();}
