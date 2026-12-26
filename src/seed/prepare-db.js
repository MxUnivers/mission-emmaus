import 'dotenv/config';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import '../app.js';
mongoose.set('autoCreate',false);
mongoose.set('autoIndex',false);
try {
 const existingOnly=process.argv.includes('--existing-only');
 if(existingOnly && !process.env.MONGO_URI)throw new Error('MONGO_URI est requis avec --existing-only.');
 if(existingOnly && !process.env.EXPECTED_MONGO_DB)throw new Error('EXPECTED_MONGO_DB est requis avec --existing-only.');
 await mongoose.connect(env.mongoUri,{autoCreate:false,autoIndex:false});
 if(process.env.EXPECTED_MONGO_DB && mongoose.connection.name!==process.env.EXPECTED_MONGO_DB)
   throw new Error('La base connectée ne correspond pas à EXPECTED_MONGO_DB.');
 const existing=existingOnly?new Set((await mongoose.connection.db.listCollections({},{nameOnly:true}).toArray()).map(c=>c.name)):null;
 const skipped=[];
 for(const name of mongoose.modelNames()) {
   const model=mongoose.model(name);
  if(existingOnly && !existing.has(model.collection.name)){skipped.push(model.collection.name);continue;}
  if(!existingOnly){try{await model.createCollection();}catch(e){if(e.code!==48)throw e;}}
   await model.createIndexes();
   console.log('Préparé :',model.collection.name);
 }
 if(skipped.length)console.log('Collections absentes, non créées :',skipped.join(', '));
} catch(e){console.error('Préparation interrompue :',e.message);process.exitCode=1;}
finally{await mongoose.disconnect();}
