import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const hash = value => createHash('sha256').update(value).digest('hex');
function list(dir) {
  return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
    const path=dir+'/'+entry.name;
    return entry.isDirectory() ? list(path) : entry.isFile() ? [path] : [];
  });
}
const files=list('src').sort();
for(const normalize of [false,true]){
  const lines=files.map(path=>{
    const content=readFileSync(join(...path.split('/')));
    const bytes=normalize ? Buffer.from(content.toString('utf8').replaceAll('\r\n','\n')) : content;
    return hash(bytes)+'  '+path+'\n';
  }).join('');
  console.log((normalize?'LF':'Octets')+' · '+files.length+' fichiers · '+hash(lines));
}
