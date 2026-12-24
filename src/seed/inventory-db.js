import 'dotenv/config';
import mongoose from 'mongoose';

// Lecture des noms uniquement. Aucune création de collection ni lecture de documents.
const uri=process.env.MONGO_URI;
if(!uri){
  console.error('MONGO_URI doit être renseignée.');
  process.exitCode=1;
}else{
  let client;
  try{
    client=new mongoose.mongo.MongoClient(uri,{serverSelectionTimeoutMS:15000});
    await client.connect();
    const {databases}=await client.db('admin').admin().listDatabases({nameOnly:true,authorizedDatabases:true});
    const lines=['# Inventaire MongoDB','',`Lecture seule le ${new Date().toISOString()}. Noms visibles avec les droits de connexion.`,''];
    for(const {name} of databases.sort((a,b)=>a.name.localeCompare(b.name))){
      lines.push('## '+name,'');
      try{
        const collections=(await client.db(name).listCollections({},{nameOnly:true,authorizedCollections:true}).toArray())
          .map(c=>c.name).sort();
        if(collections.length)for(const collection of collections)lines.push('- `'+collection+'`');
        else lines.push('Aucune collection visible.');
      }catch{
        lines.push('Accès aux collections indisponible.');
        process.exitCode=1;
      }
      lines.push('');
    }
    console.log(lines.join('\n'));
  }catch(error){
    console.error('Inventaire MongoDB indisponible ('+error.name+').');
    process.exitCode=1;
  }finally{await client?.close();}
}
