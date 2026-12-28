import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../src/worker.mjs';
const token='test-only-0123456789abcdef0123456789abcdef';
function env(){
 const sql=new DatabaseSync(':memory:');
 sql.exec(readFileSync(new URL('../migrations/0001_create_diary.sql',import.meta.url),'utf8'));
 return {SYNC_TOKEN:token,ASSETS:{fetch:()=>new Response('asset')},DB:{prepare(query){const stmt=sql.prepare(query);let args=[];return{bind(...a){args=a;return this},async first(){return stmt.get(...args)||null},async run(){return{meta:{changes:Number(stmt.run(...args).changes)}}}}}}}
}
const sample={version:1,habits:[],entries:{'2027-01-01':{waterMl:1500}},trips:[],reviews:{}};
const req=(method,body,auth=token,path='/api/diary',extra={})=>new Request('https://journal.example'+path,{method,headers:{...(auth?{Authorization:'Bearer '+auth}:{}),...(body?{'Content-Type':'application/json'}:{}),...extra},body:body?JSON.stringify(body):undefined});
test('private API; no public data and no unauthenticated write',async()=>{
 const e=env();
 for(const secret of [null,'wrong']){const r=await worker.fetch(req('GET',null,secret),e);assert.equal(r.status,401);assert.match(r.headers.get('Cache-Control'),/no-store/)}
 assert.equal((await worker.fetch(req('PUT',{expectedRevision:0,data:sample},null),e)).status,401);
 assert.equal((await worker.fetch(req('GET',null,token),{...e,SYNC_TOKEN:undefined})).status,503);
 assert.equal(await (await worker.fetch(req('GET',null,null,'/index.html'),e)).text(),'asset');
});
test('D1 schema works, initial save, read, update and stale write conflict',async()=>{
 const e=env();
 assert.deepEqual(await (await worker.fetch(req('GET'),e)).json(),{revision:0,data:null,updatedAt:null});
 const a=await worker.fetch(req('PUT',{expectedRevision:0,data:sample}),e);assert.equal(a.status,200);assert.equal((await a.json()).revision,1);
 const copy=await (await worker.fetch(req('GET'),e)).json();assert.deepEqual(copy.data,sample);
 const b=await worker.fetch(req('PUT',{expectedRevision:1,data:{...sample,entries:{}}}),e);assert.equal((await b.json()).revision,2);
 const stale=await worker.fetch(req('PUT',{expectedRevision:1,data:sample}),e);assert.equal(stale.status,409);
 assert.deepEqual((await (await worker.fetch(req('GET'),e)).json()).data.entries,{});
 const staleInitial=await worker.fetch(req('PUT',{expectedRevision:0,data:sample}),e);assert.equal(staleInitial.status,409);
});
test('validation, limits and cross-origin authorization',async()=>{
 const e=env();
 assert.equal((await worker.fetch(req('PUT',{expectedRevision:0,data:{} }),e)).status,400);
 assert.equal((await worker.fetch(req('PUT',{expectedRevision:-1,data:sample}),e)).status,400);
 assert.equal((await worker.fetch(req('PUT',{expectedRevision:0,data:sample},token,'/api/diary',{Origin:'https://attacker.example'}),e)).status,403);
 assert.equal((await worker.fetch(req('PUT',{expectedRevision:0,data:{...sample,entries:{x:'a'.repeat(1500001)}}}),e)).status,413);
});
