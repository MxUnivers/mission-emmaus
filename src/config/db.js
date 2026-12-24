import mongoose from 'mongoose';
export async function connectDB(uri) {
  mongoose.set('strictQuery',true);
  await mongoose.connect(uri,{autoCreate:false,autoIndex:false});
  console.log('MongoDB connecté');
}
export async function checkCollections() {
  const existing=new Set((await mongoose.connection.db.listCollections({}, {nameOnly:true}).toArray()).map(c=>c.name));
  return [...new Set(mongoose.modelNames().map(n=>mongoose.model(n).collection.name))].filter(n=>!existing.has(n));
}
