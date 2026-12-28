import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8'),syncSource=readFileSync(new URL('../public/cloud-sync.js',import.meta.url),'utf8');
const syncKey='happy-life-cloud-sync-v1',storeKey='happy-life-offline-v1',tokenKey='happy-life-cloud-token-v1';
const secret='test-only-0123456789abcdef0123456789abcdef';
const snapshot=state=>JSON.parse(state.store.get(storeKey));
function wait(ms=40){return new Promise(r=>setTimeout(r,ms))}
function buildServer(){let row={revision:0,data:null,updatedAt:null};return {
  state:()=>structuredClone(row),
  fetch:async(_path,options)=>{assert.equal(options.headers.Authorization,'Bearer '+secret);assert.equal(options.cache,'no-store');if(options.method==='GET')return Response.json(row);
   const {expectedRevision,data}=JSON.parse(options.body);if(expectedRevision!==row.revision)return Response.json({error:'revision_conflict'},{status:409});
   row={data,revision:row.revision+1,updatedAt:'2027-01-01T00:00:00Z'};return Response.json({revision:row.revision,updatedAt:row.updatedAt});}
}}
function makeClient(server,seed=null){
 const store=new Map(seed?[[storeKey,JSON.stringify(seed)]]:[]),nodes=new Map(),docEvents=new Map(),winEvents=new Map(),listeners=(map,n,f)=>(map.get(n)||map.set(n,[]).get(n)).push(f);
 const node=id=>{if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',innerHTML:'',hidden:false,addEventListener(){},click(){}});return nodes.get(id)};
 const ctx=vm.createContext({console,Date,Intl,JSON,Math,Number,String,Object,Array,Set,Map,RegExp,Error,URL,Blob,TextEncoder,Uint8Array,crypto:webcrypto,AbortSignal,Event,Response,setTimeout:(fn,ms)=>setTimeout(fn,Math.min(ms,10)),clearTimeout,
  localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
  document:{getElementById:node,querySelectorAll:()=>[],querySelector:()=>null,addEventListener:(n,f)=>listeners(docEvents,n,f)},
  window:{addEventListener:(n,f)=>listeners(winEvents,n,f),dispatchEvent:e=>(winEvents.get(e.type)||[]).forEach(fn=>fn(e)),scrollTo(){},isSecureContext:false},
  navigator:{onLine:true},fetch:server.fetch,alert(){},confirm:()=>true});
 vm.runInContext(app,ctx);vm.runInContext(syncSource,ctx);
 const evaluate=(expr)=>vm.runInContext(expr,ctx);
 const click=action=>{for(const f of docEvents.get('click')||[])f({target:{closest:s=>s==='[data-cloud-action]'?{dataset:{cloudAction:action},disabled:false}:null}})};
 const pair=()=>{node('cloudToken').value=secret;click('pair')};
 return {store,node,evaluate,pair,click,online:value=>{ctx.navigator.onLine=value;for(const f of winEvents.get(value?'online':'offline')||[])f({})}};
}
test('local first, cloud sync, new device restore, concurrent edit conflict',async()=>{
 const server=buildServer(),one=makeClient(server),two=makeClient(server);
 one.evaluate("date='2027-01-01';inputHandler({dataset:{field:'waterMl'},value:'1500'});inputHandler({dataset:{field:'workHours'},value:'2'})");
 assert.equal(snapshot(one).entries['2027-01-01'].waterMl,1500);
 one.pair();await wait(100);assert.equal(server.state().revision,1);assert.equal(server.state().data.entries['2027-01-01'].workHours,2);
 two.pair();await wait(100);assert.equal(snapshot(two).entries['2027-01-01'].waterMl,1500);
 one.online(false);one.evaluate("inputHandler({dataset:{field:'waterMl'},value:'1750'})");await wait();assert.equal(server.state().data.entries['2027-01-01'].waterMl,1500);
 two.evaluate("date='2027-01-01';inputHandler({dataset:{field:'waterMl'},value:'2000'})");await wait(100);assert.equal(server.state().data.entries['2027-01-01'].waterMl,2000);
 one.online(true);await wait(100);assert.equal(snapshot(one).entries['2027-01-01'].waterMl,1750);assert.equal(one.node('cloudConflict').hidden,false);
 one.click('use-cloud');await wait(100);assert.equal(snapshot(one).entries['2027-01-01'].waterMl,2000);
 assert.equal(one.node('cloudConflict').hidden,true);assert.equal(one.store.get(tokenKey),secret);
 assert.equal(JSON.parse(one.store.get(syncKey)).revision,2);
 one.click('unpair');assert.equal(one.store.has(tokenKey),false);assert.equal(snapshot(one).entries['2027-01-01'].waterMl,2000);
});
test('older local records and all original optional fields remain usable',()=>{
 const server=buildServer(),c=makeClient(server);
 c.evaluate("date='2027-01-01';const e=ensure();e.expenses.push({id:'expense1',category:'餐饮',amount:8.5,note:'午餐'});e.supplements.push({id:'supp1',name:'维生素',taken:true,note:''});e.weightKg=62;e.workHours=1.5;e.workRemarks='工作';e.values.gym=60;e.waterMl=1500;e.meals.breakfast={time:'08:00',food:'鸡蛋'};save();anchor=date;");
 const e=snapshot(c).entries['2027-01-01'];assert.equal(e.expenses[0].amount,8.5);assert.equal(e.supplements[0].name,'维生素');
 const html=c.evaluate('statsHTML()');assert.match(html,/8\.50/);assert.match(html,/1\.5/);assert.match(html,/维生素/);
 c.evaluate('db=sanitize(JSON.parse(JSON.stringify(db)))');assert.equal(c.evaluate("entry().expenses[0].id"),'expense1');
});
