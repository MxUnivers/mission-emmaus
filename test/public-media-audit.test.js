import test from 'node:test';
import assert from 'node:assert/strict';
import { allowedImageUrl, checkImage, collectPublicImages } from '../deploy/audit-public-media.mjs';

test('le contrôle des images limite les destinations et ne télécharge aucun corps',async()=>{
  for(const url of ['http://images.unsplash.com/a','https://images.unsplash.com.evil.test/a',
    'https://user@images.unsplash.com/a','https://127.0.0.1/a','https://images.unsplash.com:444/a'])
    assert.equal(allowedImageUrl(url),null);
  let requests=0;
  const status=await checkImage('https://images.unsplash.com/a',async(url,options)=>{
    requests++;assert.equal(options.method,'HEAD');assert.equal(options.redirect,'manual');
    return new Response(null,{status:302,headers:{location:'https://127.0.0.1/private'}});
  });
  assert.equal(status,'redirection non vérifiée');assert.equal(requests,1);
  assert.equal(await checkImage('https://ik.imagekit.io/a',async()=>
    new Response(null,{status:200,headers:{'content-type':'image/jpeg'}})),'OK');
  assert.equal(await checkImage('https://ik.imagekit.io/a',async()=>new Response(null,{status:404})),'HTTP 404');
});

test('le relevé parcourt les pages et déduplique les images publiques',async()=>{
  const calls=[];
  const get=async(url,options)=>{
    const path=new URL(url);calls.push(path.pathname+path.search);
    assert.equal(options.redirect,'error');
    let body={data:[],pagination:{pages:1}};
    if(path.pathname==='/api/settings')body={logo:'https://ik.imagekit.io/logo'};
    if(path.pathname==='/api/pages')body={data:[{key:'home.hero',image:'https://ik.imagekit.io/logo'}],pagination:{pages:1}};
    if(path.pathname==='/api/gallery/folders')body={data:[{_id:'folder',coverImage:'https://ik.imagekit.io/cover'}],pagination:{pages:1}};
    if(path.pathname==='/api/gallery/folders/folder')body={images:[{_id:'photo',imageUrl:'https://ik.imagekit.io/photo'}]};
    return new Response(JSON.stringify(body),{status:200});
  };
  const images=await collectPublicImages(get);
  assert.equal(images.size,3);assert.deepEqual(images.get('https://ik.imagekit.io/logo'),['logo','page home.hero']);
  assert.ok(calls.some(path=>path.startsWith('/api/pages?published=true')));
  assert.ok(calls.some(path=>path.startsWith('/api/gallery/folders/folder')));
});
