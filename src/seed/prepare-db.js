import 'dotenv/config';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import '../app.js';
mongoose.set('autoCreate',false);
mongoose.set('autoIndex',false);
try {
 await mongoose.connect(env.mongoUri,{autoCreate:false,autoIndex:false});
 for(const name of mongoose.modelNames()) {
   const model=mongoose.model(name);
   try{await model.createCollection();}catch(e){if(e.code!==48)throw e;}
   await model.createIndexes();
   console.log('Préparé :',model.collection.name);
 }
} catch(e){console.error('Préparation interrompue :',e.message);process.exitCode=1;}
finally{await mongoose.disconnect();}
