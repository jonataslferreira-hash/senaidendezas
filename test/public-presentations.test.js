import test from 'node:test';
import assert from 'node:assert/strict';
import {createR2Handler} from '../cloudflare/r2-worker.js';
import {spotifyMetadata} from '../src/spotify.js';
test('link de apresentação lê sem login, exige dono para revogar e não aceita edição pública',async()=>{
  const files=new Map(),owner='11111111-1111-4111-8111-111111111111';let uid=owner;
  const env={FILES:{put:async(key,body,options)=>{files.set(key,{body:await new Response(body).text(),customMetadata:options.customMetadata});return{key};},get:async key=>files.get(key),head:async key=>files.get(key),delete:async key=>files.delete(key)}};
  const handler=createR2Handler(async()=>({id:uid,email_confirmed_at:'now'}));
  const make=(path,method='GET',auth=false,body)=>new Request('https://files.example'+path,{method,headers:{Origin:'http://localhost:5173',...(auth?{Authorization:'Bearer '+('x'.repeat(30))}:{}),...(body?{'Content-Type':'application/json','Content-Length':String(body.length)}:{})},...(body?{body}:{})});
  assert.equal((await handler(make('/presentations','POST',false,'{}'),env)).status,401);
  const created=await handler(make('/presentations','POST',true,'{"version":1}'),env);assert.equal(created.status,201);const {token}=await created.json();
  const path='/presentations/'+token,read=await handler(make(path),env);assert.equal(read.status,200);assert.equal(await read.text(),'{"version":1}');
  assert.equal((await handler(make(path,'PUT',false,'{}'),env)).status,401);
  uid='22222222-2222-4222-8222-222222222222';assert.equal((await handler(make(path,'DELETE',true),env)).status,403);
  uid=owner;assert.equal((await handler(make(path,'DELETE',true),env)).status,200);assert.equal((await handler(make(path),env)).status,404);
});
test('Spotify importa metadados públicos sem Worker, login ou SQL e conserva o link válido se a consulta falhar',async()=>{
  const original=global.fetch,calls=[];
  try{global.fetch=async url=>{calls.push(String(url));return Response.json({title:'Faixa de teste',thumbnail_url:'https://image.example/cover.jpg'});};
    const result=await spotifyMetadata('https://open.spotify.com/intl-pt/track/05TXKw2pxqf8ETIUdvEy6C?si=abc');assert.equal(result.title,'Faixa de teste');assert.equal(calls.length,1);assert.ok(calls[0].startsWith('https://open.spotify.com/oembed?'));
    global.fetch=async()=>{throw Error('Offline');};const fallback=await spotifyMetadata('https://open.spotify.com/track/05TXKw2pxqf8ETIUdvEy6C');assert.equal(fallback.id,result.id);assert.equal(fallback.title,'ドタバタちょろゴンず');
    await assert.rejects(()=>spotifyMetadata('https://example.com/file'));
  }finally{global.fetch=original;}
});

test('dono atualiza apresentação sem trocar token e condição impede recriação após exclusão',async()=>{
 const {writePublicPresentation}=await import('../cloudflare/presentation-worker.js');const files=new Map();let serial=0,deletedDuringPut=false;
 const env={FILES:{head:async k=>files.get(k),put:async(k,b,o)=>{if(o.onlyIf){if(deletedDuringPut)files.delete(k);if(files.get(k)?.etag!==o.onlyIf.etagMatches)return null;}const obj={etag:String(++serial),body:await new Response(b).text(),customMetadata:o.customMetadata};files.set(k,obj);return obj;},get:async k=>files.get(k),delete:async k=>files.delete(k)}};
 const owner={id:'owner'},req=(path,method,body)=>new Request('https://w'+path,{method,headers:body?{'Content-Type':'application/json','Content-Length':String(body.length)}:{},...(body?{body}:{})});
 const result=await (await writePublicPresentation(req('/presentations','POST','{}'),env,owner,{})).json();const path='/presentations/'+result.token;
 assert.equal((await writePublicPresentation(req(path,'PUT','{"updated":true}'),env,{id:'other'},{})).status,403);
 assert.equal((await writePublicPresentation(req(path,'PUT','{"updated":true}'),env,owner,{})).status,200);assert.equal(files.get('presentations/'+result.token).body,'{"updated":true}');
 deletedDuringPut=true;assert.equal((await writePublicPresentation(req(path,'PUT','{}'),env,owner,{})).status,409);assert.equal(files.has('presentations/'+result.token),false);
});
