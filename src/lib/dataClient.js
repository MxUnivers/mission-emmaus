import { apiFetch } from './api';
const paths = { events:'events', programs:'programs', communities:'communities', videos:'videos', testimonials:'testimonials', gallery_folders:'gallery/folders', gallery_images:'gallery/images', contact_messages:'messages', site_settings:'settings', profiles:'users' };
const camel = s => s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const snake = s => s.replace(/[A-Z]/g, c => '_' + c.toLowerCase());
function encode(obj) {
  if (Array.isArray(obj)) return obj.map(encode);
  if (!obj || typeof obj !== 'object') return obj;
  return Object.fromEntries(Object.entries(obj).filter(([k]) => !['id','_id','__v','created_at','updated_at','createdAt','updatedAt'].includes(k)).map(([k,v]) => [k === 'folder_id' ? 'folder' : camel(k), encode(v)]));
}
function decode(obj) {
  if (Array.isArray(obj)) return obj.map(decode);
  if (!obj || typeof obj !== 'object') return obj;
  const out = {};
  for (const [k,v] of Object.entries(obj)) { out[k] = decode(v); out[snake(k)] = out[k]; }
  if (obj._id) out.id = obj._id;
  if (obj.folder) out.folder_id = typeof obj.folder === 'object' ? obj.folder._id : obj.folder;
  return out;
}
class Query {
  constructor(table) { this.table=table; this.filters={}; this.method='GET'; this.max=100; }
  select(_fields, options={}) { this.head=options.head; return this; }
  order(field, options={}) { this.sort=(options.ascending === false ? '-' : '') + camel(field); return this; }
  locale(lang) { this.lang=lang; return this; }
  page(n) { this.pageNumber=n; return this; }
  limit(n) { this.max=n; return this; }
  eq(k,v) { this.filters[camel(k)]=v; return this; }
  gte(k,v) { (this.ranges ||= []).push([camel(k),v]); return this; }
  maybeSingle() { this.single=true; return this; }
  single() { this.single=true; return this; }
  insert(body) { this.method='POST'; this.body=body; return this; }
  update(body) { this.method='PUT'; this.body=body; return this; }
  delete() { this.method='DELETE'; return this; }
  then(resolve,reject) { return this.run().then(resolve,reject); }
  async run() {
    try {
      const path=paths[this.table]; if (!path) throw new Error('Ressource inconnue');
      const id=this.filters.id; const base='/api/'+path;
      if (this.table === 'site_settings') {
        const data=await apiFetch(base,{method:this.method === 'GET' ? 'GET' : 'PUT',body:this.body ? encode(this.body) : undefined,lang:this.lang || 'fr'});
        return {data:this.single ? decode(data) : [decode(data)],error:null};
      }
      if (this.method !== 'GET') {
        const data=await apiFetch(base+(id ? '/'+encodeURIComponent(id) : ''),{method:this.method,body:this.body ? encode(this.body) : undefined,lang:this.lang || 'fr'});
        return {data:decode(data),error:null};
      }
      if (id) { const data=await apiFetch(base+'/'+encodeURIComponent(id),{lang:this.lang || 'fr'}); return {data:decode(data),error:null}; }
      const params=new URLSearchParams({lang:this.lang || 'fr',limit:String(this.max),page:String(this.pageNumber || 1)});
      if (this.sort) params.set('sort',this.sort);
      for (const [k,v] of Object.entries(this.filters)) params.set(k === 'folderId' ? 'folder' : k,String(v));
      const result=await apiFetch(base+'?'+params);
      let rows=result.data || [];
      for (const [k,v] of this.ranges || []) rows=rows.filter(row => row[k] >= v);
      return {data:this.head ? null : decode(rows), count:this.ranges?.length ? rows.length : (result.pagination?.total ?? rows.length),error:null};
    } catch (error) { return {data:null,error,count:0}; }
  }
}
export const dataClient = { from: table => new Query(table) };
export default dataClient;

