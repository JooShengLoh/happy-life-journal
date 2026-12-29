'use strict';
/* Private, single-user optional D1 sync; all writes remain local first. */
(()=>{
  const TOKEN_KEY='happy-life-cloud-token-v1', META_KEY='happy-life-cloud-sync-v1';
  const canonical=value=>JSON.stringify(value===undefined?null:value,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
  let token='',meta={revision:null,hash:null,updatedAt:null},message='',conflict=null,busy=false,pending=false,timer=null,authFailed=false;
  try{token=localStorage.getItem(TOKEN_KEY)||'';const saved=JSON.parse(localStorage.getItem(META_KEY)||'null');if(saved&&Number.isSafeInteger(saved.revision)&&typeof saved.hash==='string')meta=saved}catch{}
  const node=id=>document.getElementById(id);
  let noticeTimer,waiting=false,failed=false,manual=false,checkedAt='';
  const clock=()=>new Date().toLocaleTimeString('zh-MY',{hour:'2-digit',minute:'2-digit',hour12:false});
  const badge=node('saveStatus');
  const toast=document.createElement('div');
  toast.className='cloudToast';toast.setAttribute('role','status');toast.setAttribute('aria-live','polite');
  document.body.appendChild(toast);
  function clearNotice(){clearTimeout(noticeTimer);toast.classList.remove('show');toast.textContent=''}
  function notify(text){
    clearNotice();toast.textContent=text;toast.classList.add('show');
    noticeTimer=setTimeout(clearNotice,3600);
  }
  function paint(){
    if(!badge)return;
    let label='仅存本机',tone='local';
    if(!storeOK||readFailure){label='保存异常';tone='error'}
    else if(!token){label='仅存本机'}
    else if(conflict){label='同步冲突';tone='error'}
    else if(authFailed){label='请检查密码';tone='error'}
    else if(!navigator.onLine){label='离线 · 本机';tone='wait'}
    else if(failed){label='同步失败';tone='error'}
    else if(waiting){label=busy?'同步中…':'待上传';tone='wait'}
    else if(checkedAt){label='✓ 已同步 '+checkedAt;tone='ok'}
    else{label='正在核对';tone='wait'}
    badge.textContent=label;badge.dataset.tone=tone;
    badge.setAttribute('aria-label',label+'，打开云端同步设置');
  }
  function connected(text,announce=true){
    waiting=false;failed=false;checkedAt=clock();status(text);
    if(announce||manual)notify('✓ '+text+' · '+checkedAt);
  }
  if(badge){
    badge.tabIndex=0;badge.setAttribute('role','button');
    const open=()=>{if(page!=='settings')setPage('settings');node('cloudStatus')?.scrollIntoView({block:'center'})};
    badge.addEventListener('click',open);badge.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}});
  }
  const status=m=>{message=m;refresh()};
  const snapshot=()=>canonical(db);
  const hash=async str=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(str))),b=>b.toString(16).padStart(2,'0')).join('');
  const isEmpty=()=>snapshot()===canonical(emptyDB());
  function lastAt(s){try{return new Date(s).toLocaleString('zh-MY')}catch{return s||''}}
  function refresh(){
    paint();
    const statusNode=node('cloudStatus');if(statusNode)statusNode.textContent=message||(token?(navigator.onLine?'已连接同步密码 · 等待同步':'离线中 · 记录仍保存于手机'):'尚未启用云端同步');
    const pair=node('cloudPair'),connected=node('cloudConnected'),problem=node('cloudConflict'),last=node('cloudLast');
    if(pair)pair.hidden=!!token;
    if(connected)connected.hidden=!token;
    if(problem)problem.hidden=!conflict;
    if(last)last.textContent=meta.updatedAt?'云端版本 '+meta.revision+' · 上次写入 '+lastAt(meta.updatedAt):'还没有成功同步';
    document.querySelectorAll('[data-cloud-action]').forEach(b=>{b.disabled=busy});
  }
  function html(){
    return '<div class="section-title"><h2>私人云端同步</h2><span>可选 · Cloudflare D1</span></div><section class="card settingsCard"><p>离线也能正常记录。联网时，使用自己的同步密码，把记录同步到私人数据库。</p>'+
      '<div id="cloudStatus" class="cloud-status" role="status"></div><div id="cloudPair" class="cloud-pair"><label class="field">私人同步密码<input id="cloudToken" type="password" autocomplete="off" spellcheck="false" placeholder="输入在 Cloudflare 设置的 SYNC_TOKEN"></label><p class="cloud-note">密码只保存在此设备，用于授权同步。不是 ChatGPT 登录密码。请使用足够长的随机密码，不要与他人分享。</p><button type="button" class="primary" data-cloud-action="pair">连接并同步</button></div>'+
      '<div id="cloudConnected" class="cloud-connected" hidden><p id="cloudLast" class="cloud-note"></p><div class="cloud-controls"><button type="button" class="primary" data-cloud-action="sync">立即同步</button><button type="button" class="secondary" data-cloud-action="unpair">断开云端连接（保留本机记录）</button></div></div>'+
      '<div id="cloudConflict" class="cloud-conflict" hidden><h3>本机与云端记录不同</h3><p>没有自动覆盖任何一边。请先导出本机备份，再选择保留哪一份。此操作适用于整本日记。</p><button type="button" class="secondary" data-cloud-action="backup">导出本机备份</button><button type="button" class="secondary" data-cloud-action="keep-local">保留本机并覆盖云端</button><button type="button" class="secondary" data-cloud-action="use-cloud">下载云端并替换本机</button></div>'+
      '<p class="cloud-note">同一私人同步密码可用于其他设备。不同设备的同时修改会提示冲突，不会静默覆盖。</p></section>';
  }
  async function api(method='GET',body){
    const headers={'Authorization':'Bearer '+token,'Accept':'application/json'};
    if(body)headers['Content-Type']='application/json';
    const response=await fetch('/api/diary',{method,headers,body:body?JSON.stringify(body):undefined,cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(15000)});
    const data=await response.json().catch(()=>({}));
    if(!response.ok){const e=new Error(data.error||'request_failed');e.status=response.status;throw e}
    if(!Number.isSafeInteger(data.revision)||data.revision<0)throw new Error('invalid_server_response');
    return data;
  }
  function setMeta(revision,digest,updatedAt){
    meta={revision,hash:digest,updatedAt};localStorage.setItem(META_KEY,JSON.stringify(meta));
  }
  function schedule(ms=1000){
    if(!token||conflict||authFailed)return;
    if(timer)clearTimeout(timer);
    timer=setTimeout(()=>{timer=null;sync()},ms);
  }
  function changed(){
    clearNotice();waiting=true;failed=false;
    if(!token||conflict||authFailed){refresh();return}
    status(navigator.onLine?'已存本机，等待上传':'离线中 · 联网后上传');
    if(busy)pending=true;else schedule(750)
  }
  async function applyRemote(remote,start){
    const incoming=sanitize(remote.data),incomingHash=await hash(canonical(incoming));
    if(snapshot()!==start){pending=true;return false}
    localStorage.setItem(STORAGE,JSON.stringify(incoming));db=incoming;readFailure=false;storeOK=true;
    $('saveStatus').textContent='已保存本机 ✓';$('storageWarning').hidden=true;setMeta(remote.revision,incomingHash,remote.updatedAt);
    render();connected('已从云端更新');return true;
  }
  async function upload(expected,start,digest){
    const result=await api('PUT',{expectedRevision:expected,data:JSON.parse(start)});
    setMeta(result.revision,digest,result.updatedAt);
    if(snapshot()!==start){pending=true;waiting=true;status('已存本机，等待上传');return}
    connected('已同步到云端');
  }
  async function handleError(err){
    failed=true;clearNotice();
    if(err.status===409){try{conflict=await api();status('云端已有新修改，请先选择保留哪一份。')}catch{status('发生同步冲突，请稍后手动同步。')}}
    else if(err.status===401){authFailed=true;status('同步密码不正确，请断开连接后重新输入。')}
    else if(err.status===503)status('Cloudflare 数据库或同步密码还没有设置好。')
    else if(err.status===413)status('日记数据超过同步大小限制。请先导出本机备份。')
    else status(navigator.onLine?'暂未同步成功；本机资料仍保留，请稍后重试。':'目前离线，联网后再同步。');
  }
  async function sync(explicit=false){
    if(!token||conflict||authFailed)return;
    if(busy){pending=true;return}
    if(!navigator.onLine){status('目前离线，联网后再同步。');return}
    if(readFailure||!storeOK){status('本机储存异常，请先导出备份再同步。');return}
    manual=explicit;busy=true;failed=false;pending=false;status('正在安全同步…');
    try{
      const start=snapshot(),digest=await hash(start),remote=await api();
      if(snapshot()!==start){pending=true;return}
      if(remote.revision===0&&remote.data===null){
        if(meta.revision!==null&&meta.revision>0){conflict=remote;status('数据库为空，但设备有旧同步记录。请确认是否重新上传。')}
        else await upload(0,start,digest);
        return;
      }
      const rdata=sanitize(remote.data),rhash=await hash(canonical(rdata));
      if(snapshot()!==start){pending=true;return}
      if(rhash===digest){const show=waiting||manual;setMeta(remote.revision,digest,remote.updatedAt);connected('本机与云端已同步',show);return}
      if(meta.revision===null){
        if(isEmpty())await applyRemote(remote,start);
        else if(canonical(remote.data)===canonical(emptyDB()))await upload(remote.revision,start,digest);
        else{conflict=remote;status('发现不同的本机与云端记录，请选择保留哪一份。')}
      }else if(digest===meta.hash){
        await applyRemote(remote,start);
      }else if(remote.revision===meta.revision&&(rhash===meta.hash||await hash(canonical(remote.data))===meta.hash)){
        if(snapshot()!==start){pending=true;return}
        await upload(remote.revision,start,digest);
      }else{
        conflict=remote;status('两部设备都有更改，请选择保留哪一份。');
      }
    }catch(err){await handleError(err)}
    finally{busy=false;refresh();
      if(conflict)notify('同步冲突 · 两边记录都已保留');
      else if(authFailed)notify('同步密码不正确 · 记录保留在本机');
      else if(failed&&manual)notify('未同步 · 请查看同步设置');
      manual=false;if(pending&&!conflict&&!authFailed)schedule(900)}
  }
  async function resolve(useCloud){
    if(!conflict||busy)return;
    if(useCloud&&conflict.data===null){alert('云端没有记录，不能用空数据库替换本机。');return}
    if(!confirm(useCloud?'确定用云端整本日记替换本机？请先备份本机记录。':'确定以本机整本日记覆盖云端？请先确认另一部设备的记录已经备份。'))return;
    busy=true;pending=false;status('正在处理…');
    try{
      const start=snapshot(),digest=await hash(start);
      if(useCloud){
        const latest=await api();if(latest.data===null)throw new Error('empty_cloud');
        if(await applyRemote(latest,start))conflict=null;
      }else{
        await upload(conflict.revision,start,digest);conflict=null;
      }
      if(!conflict)status('同步完成');
    }catch(err){await handleError(err)}
    finally{busy=false;refresh();
      if(conflict)notify('同步冲突 · 两边记录都已保留');
      else if(authFailed)notify('同步密码不正确 · 记录保留在本机');
      else if(failed&&manual)notify('未同步 · 请查看同步设置');
      manual=false;if(pending&&!conflict&&!authFailed)schedule()}
  }
  function pair(){
    const input=node('cloudToken'),value=input?.value.trim()||'';
    if(value.length<32){status('请输入至少 32 个字符的私人同步密码。');return}
    try{
      localStorage.setItem(TOKEN_KEY,value);localStorage.removeItem(META_KEY);token=value;meta={revision:null,hash:null,updatedAt:null};authFailed=false;conflict=null;input.value='';checkedAt='';clearNotice();refresh();sync(true);
    }catch{status('本机无法保存同步密码，请检查浏览器储存设置。')}
  }
  function unpair(){
    if(busy||!confirm('断开云端连接？本机和云端资料都不会删除。'))return;
    try{localStorage.removeItem(TOKEN_KEY);localStorage.removeItem(META_KEY)}catch{}
    token='';checkedAt='';clearNotice();meta={revision:null,hash:null,updatedAt:null};authFailed=false;conflict=null;if(timer)clearTimeout(timer);status('已断开连接 · 本机记录保留');
  }
  document.addEventListener('click',ev=>{
    const b=ev.target.closest('[data-cloud-action]');if(!b||b.disabled)return;
    const a=b.dataset.cloudAction;if(a==='pair')pair();else if(a==='sync'){authFailed=false;if(conflict)status('请先处理同步冲突。');else sync(true)}else if(a==='unpair')unpair();else if(a==='backup')backup();else if(a==='keep-local')resolve(false);else if(a==='use-cloud')resolve(true);
  });
  window.addEventListener('diary-saved',changed);
  window.addEventListener('online',()=>{checkedAt='';refresh();schedule(250)});
  window.addEventListener('offline',()=>{clearNotice();checkedAt='';if(token)status('离线中 · 本机记录不受影响')});
  window.addEventListener('storage',ev=>{if(ev.key===STORAGE&&token)schedule()});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')schedule(500)});
  const check=()=>{
    if(!token||busy||timer||conflict||authFailed||document.hidden||!navigator.onLine)return;
    if(document.activeElement?.matches('input,textarea,select,[contenteditable]'))return;
    sync()
  };
  setInterval(check,30000);
  window.addEventListener('focus',check);
  window.cloudDiary={html,refresh,saveNow(){
    if(!token){notify('已存本机 · 尚未开启云端同步');return}
    if(conflict||authFailed||!navigator.onLine){notify(conflict?'同步冲突 · 请查看设置':authFailed?'请检查同步密码':'已存本机 · 联网后上传');return}
    clearTimeout(timer);timer=null;sync(true)
  }};
  refresh();
  if(token)schedule(500);
})();
