const MAX_BYTES=1_500_000;
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff'};
const reply=(status,payload)=>new Response(JSON.stringify(payload),{status,headers});
const encoder=new TextEncoder();
async function authorized(request,env){
  const secret=env.SYNC_TOKEN;
  if(typeof secret!=='string'||secret.length<32)return false;
  const value=request.headers.get('Authorization')||'';
  if(!value.startsWith('Bearer ')||value.length>2048)return false;
  const [a,b]=await Promise.all([crypto.subtle.digest('SHA-256',encoder.encode(value.slice(7))),crypto.subtle.digest('SHA-256',encoder.encode(secret))]);
  const x=new Uint8Array(a),y=new Uint8Array(b);let diff=0;
  for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0;
}
async function cappedJson(request){
  const stated=Number(request.headers.get('Content-Length')||0);
  if(stated>MAX_BYTES)throw new Error('too-large');
  if(!request.body)throw new Error('invalid');
  const reader=request.body.getReader();let size=0;const parts=[];
  try{
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();throw new Error('too-large')}parts.push(value)}
  }finally{reader.releaseLock()}
  const bytes=new Uint8Array(size);let off=0;for(const part of parts){bytes.set(part,off);off+=part.byteLength}
  return JSON.parse(new TextDecoder().decode(bytes));
}
function plainObject(o){return !!o&&typeof o==='object'&&!Array.isArray(o)}
function validData(data){
  return plainObject(data)&&data.version===1&&plainObject(data.entries)&&Array.isArray(data.habits)&&Array.isArray(data.trips)&&(!data.reviews||plainObject(data.reviews));
}
async function readDiary(env){return await env.DB.prepare('SELECT revision, payload, updated_at FROM diary WHERE id = 1').first()}
async function syncApi(request,env){
  if(!env.DB||typeof env.SYNC_TOKEN!=='string'||env.SYNC_TOKEN.length<32)return reply(503,{error:'not_configured'});
  if(!await authorized(request,env))return reply(401,{error:'unauthorized'});
  if(request.method==='GET'){
    const row=await readDiary(env);
    return reply(200,row?{revision:row.revision,data:JSON.parse(row.payload),updatedAt:row.updated_at}:{revision:0,data:null,updatedAt:null});
  }
  if(request.method!=='PUT')return reply(405,{error:'method_not_allowed'});
  const origin=request.headers.get('Origin');
  if(origin&&origin!==new URL(request.url).origin)return reply(403,{error:'origin_mismatch'});
  let body;try{body=await cappedJson(request)}catch(e){return reply(e.message==='too-large'?413:400,{error:e.message==='too-large'?'too_large':'invalid_json'})}
  if(!plainObject(body)||!Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<0||body.expectedRevision>=Number.MAX_SAFE_INTEGER||!validData(body.data))return reply(400,{error:'invalid_payload'});
  const expected=body.expectedRevision,payload=JSON.stringify(body.data),updatedAt=new Date().toISOString();
  let result;
  if(expected===0){
    result=await env.DB.prepare('INSERT OR IGNORE INTO diary (id, revision, payload, updated_at) VALUES (1, 1, ?, ?)').bind(payload,updatedAt).run();
  }else{
    result=await env.DB.prepare('UPDATE diary SET payload = ?, updated_at = ?, revision = revision + 1 WHERE id = 1 AND revision = ?').bind(payload,updatedAt,expected).run();
  }
  if(result.meta?.changes!==1)return reply(409,{error:'revision_conflict'});
  return reply(200,{revision:expected+1,updatedAt});
}
export default {
  async fetch(request,env){
    const path=new URL(request.url).pathname;
    if(path==='/api/diary'){
      try{return await syncApi(request,env)}catch(e){console.warn('Diary API failed:',e?.name||'Error');return reply(500,{error:'server_error'})}
    }
    if(path.startsWith('/api/'))return reply(404,{error:'not_found'});
    return env.ASSETS.fetch(request);
  }
};
