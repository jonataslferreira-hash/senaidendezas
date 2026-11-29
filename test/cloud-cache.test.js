import test from 'node:test';
import assert from 'node:assert/strict';
import {readCloudListCache,writeCloudListCache,createTaskPool} from '../src/cloud-cache.js';
function memory(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};}
test('cache da lista é limitado, por conta e não guarda dados sensíveis extras',()=>{
 const storage=memory(),items=[{path:'r2:lesson',id:'lesson',title:'Aula',bytes:100,updatedAt:'2026-01-01',token:'secret'},{path:'../../bad',title:'inválido'}];assert.equal(writeCloudListCache('ana',items,storage,1000),true);const result=readCloudListCache('ana',storage,1001);assert.equal(result.items.length,1);assert.equal(result.items[0].title,'Aula');assert.equal(result.items[0].token,undefined);assert.equal(readCloudListCache('bia',storage,1001),null);assert.equal(readCloudListCache('ana',storage,1000+31*86400000),null);assert.equal(writeCloudListCache('bad/uid',items,storage,1000),false);
});
test('armazenamento indisponível não impede a aplicação',()=>{const s={getItem(){throw Error()},setItem(){throw Error()}};assert.equal(readCloudListCache('ana',s),null);assert.equal(writeCloudListCache('ana',[],s),false);});
test('fila limita requisições concorrentes',async()=>{const pool=createTaskPool(2);let active=0,max=0;await Promise.all(Array.from({length:5},()=>pool.run(async()=>{active++;max=Math.max(max,active);await new Promise(r=>setTimeout(r,5));active--;})));assert.equal(max,2);});
