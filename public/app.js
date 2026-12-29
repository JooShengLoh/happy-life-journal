'use strict';
const STORAGE='happy-life-offline-v1';
const MAX_DATE='2099-12-31',MIN_DATE='2020-01-01';
const $=id=>document.getElementById(id);
const groups=[['health','身体与休息'],['growth','学习与成长'],['life','生活与享受'],['custom','自选习惯']];
const defaults=[
 {id:'gym',name:'健身房运动',icon:'🧘',kind:'minutes',goal:60,group:'health',active:true},
 {id:'practice',name:'居家拉筋 / 核心',icon:'🌿',kind:'minutes',goal:20,group:'health',active:true},
 {id:'sleep',name:'昨晚睡眠',icon:'🌙',kind:'hours',goal:0,group:'health',active:true},
 {id:'ai',name:'AI 学习',icon:'💡',kind:'minutes',goal:30,group:'growth',active:true},
 {id:'reading',name:'阅读 / 激励书籍',icon:'📖',kind:'minutes',goal:30,group:'growth',active:true},
 {id:'house',name:'整理家务',icon:'🏠',kind:'minutes',goal:15,group:'life',active:true},
 {id:'tv',name:'追剧 / 娱乐',icon:'🎬',kind:'minutes',goal:0,group:'life',active:true}
];
const moods=[['great','🤩','开心'],['good','😊','不错'],['calm','😌','平静'],['tired','😴','疲累'],['low','😔','低落']];
const meals=[['breakfast','☀️','早餐','例如：鸡蛋、咖啡、面包'],['lunch','🍚','午餐','例如：米饭、鱼、青菜'],['dinner','🌙','晚餐','例如：汤、豆腐、蔬菜'],['snack','☕','加餐（选填）','例如：水果、下午茶']];
const expenseCats=['餐饮','日用品 / 购物','交通','医疗 / 保健','工作','娱乐 / 旅行','家庭','其他'];
const courses=['Wheel Yoga（可选）','Hatha Yoga','Inside Flow','Bhangra','Inside Flow','Vinyasa','自由休息 / 运动'];
const weekdays=['日','一','二','三','四','五','六'];
function esc(x){return String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function clean(x,max=2000){return typeof x==='string'?x.slice(0,max):''}
function nowDate(){const d=new Date(),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())}
function dt(s){return new Date(s+'T00:00:00Z')}
function iso(d){return d.toISOString().slice(0,10)}
function validDate(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(dt(s))&&iso(dt(s))===s&&s>=MIN_DATE&&s<=MAX_DATE}
function shift(s,n){const x=dt(s);x.setUTCDate(x.getUTCDate()+n);return iso(x)}
function monthShift(s,n){const x=dt(s);x.setUTCDate(1);x.setUTCMonth(x.getUTCMonth()+n);return iso(x)}
function short(s){const d=dt(s);return (d.getUTCMonth()+1)+'月'+d.getUTCDate()+'日'}
function long(s){return s.slice(0,4)+'年'+short(s)}
function inRange(s){return s<MIN_DATE?MIN_DATE:s>MAX_DATE?MAX_DATE:s}
function time(x){return typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x)?x:''}
function num(x,max){return typeof x==='number'&&Number.isFinite(x)&&x>=0?Math.min(x,max):null}
function fmt(n){return Number(n.toFixed(2)).toString()}
function hrs(n){return fmt(n/60)+' 小时'}
function liters(n){return Number((n/1000).toFixed(3)).toString()}
function positive(v){return v===true||typeof v==='number'&&v>0}
function makeId(prefix){return prefix+'_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8)}
function emptyDB(){return {version:1,habits:defaults.map(h=>({...h})),entries:Object.create(null),trips:[],reviews:Object.create(null)}}
function freshEntry(){return {values:Object.create(null),meals:Object.create(null),waterMl:null,bedtime:'',wakeTime:'',course:'',mood:'',highlight:'',learning:'',tomorrow:'',note:'',workHours:null,workRemarks:'',weightKg:null,expenses:[],supplements:[],noSpend:false}}
function blankTrip(s){return {id:'',start:s,end:s,place:'',note:''}}
function cleanHabit(h){if(!h||typeof h.id!=='string'||!/^[a-zA-Z0-9_-]{1,60}$/.test(h.id)||!['minutes','hours','check'].includes(h.kind))return null;return {id:h.id,name:clean(h.name,60).trim()||'自选活动',icon:clean(h.icon,8)||'🌱',kind:h.kind,goal:num(h.goal,h.kind==='hours'?24:1440)||0,group:groups.some(g=>g[0]===h.group)?h.group:'custom',active:h.active!==false}}
function cleanExpense(x){if(!x||typeof x!=='object')return null;return {id:typeof x.id==='string'&&/^[a-zA-Z0-9_-]{1,60}$/.test(x.id)?x.id:makeId('expense'),category:expenseCats.includes(x.category)?x.category:'其他',amount:num(x.amount,100000000),note:clean(x.note,250)}}
function cleanSupplement(x){if(!x||typeof x!=='object')return null;return {id:typeof x.id==='string'&&/^[a-zA-Z0-9_-]{1,60}$/.test(x.id)?x.id:makeId('supp'),name:clean(x.name,100),taken:x.taken===true,note:clean(x.note,250)}}
function hasSpend(e){return e.expenses.some(x=>x.amount!==null)}
function expenseTotal(e){return e.expenses.reduce((a,x)=>a+(x.amount??0),0)}
function money(n){return Number(n).toLocaleString('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2})}
function reviewKey(){return period+':'+bounds(anchor,period)[0]}
function sanitize(raw){if(!raw||raw.version!==1||!raw.entries||!Array.isArray(raw.habits)||!Array.isArray(raw.trips))throw Error('这不是有效的成长日记备份。');const db=emptyDB();db.habits=raw.habits.slice(0,40).map(cleanHabit).filter(Boolean).filter((h,i,a)=>a.findIndex(x=>x.id===h.id)===i);if(!db.habits.length)db.habits=defaults.map(h=>({...h}));for(const [day,e] of Object.entries(raw.entries)){if(!validDate(day)||!e||typeof e!=='object')continue;const v=freshEntry();for(const [id,n] of Object.entries(e.values||{})){if(/^[a-zA-Z0-9_-]{1,60}$/.test(id)&&!['__proto__','constructor','prototype'].includes(id)){const h=db.habits.find(x=>x.id===id);v.values[id]=typeof n==='boolean'?n:num(n,h?.kind==='hours'?24:1440)}}for(const m of meals){const x=e.meals?.[m[0]];if(x&&typeof x==='object')v.meals[m[0]]={time:time(x.time),food:clean(x.food)}}v.waterMl=num(e.waterMl,20000);v.bedtime=time(e.bedtime);v.wakeTime=time(e.wakeTime);for(const k of ['course','highlight','learning','tomorrow','note'])v[k]=clean(e[k],k==='course'?100:5000);v.mood=moods.some(m=>m[0]===e.mood)?e.mood:'';v.workHours=num(e.workHours,24);v.workRemarks=clean(e.workRemarks,5000);v.weightKg=num(e.weightKg,500);if(v.weightKg===0)v.weightKg=null;v.expenses=(Array.isArray(e.expenses)?e.expenses:[]).slice(0,100).map(cleanExpense).filter(Boolean);v.supplements=(Array.isArray(e.supplements)?e.supplements:[]).slice(0,50).map(cleanSupplement).filter(Boolean);v.noSpend=e.noSpend===true;db.entries[day]=v}db.trips=raw.trips.slice(0,100).filter(t=>t&&typeof t.id==='string'&&validDate(t.start)&&validDate(t.end)&&t.start<=t.end&&(+dt(t.end)-+dt(t.start))/86400000<=365).map(t=>({id:/^[a-zA-Z0-9_-]{1,60}$/.test(t.id)?t.id:makeId('trip'),start:t.start,end:t.end,place:clean(t.place,120).trim()||'旅行',note:clean(t.note,500)}));for(const [k,v] of Object.entries(raw.reviews||{})){if(/^(week|month|year):\d{4}-\d{2}-\d{2}$/.test(k)&&validDate(k.split(':')[1])&&v&&typeof v==='object')db.reviews[k]={reflection:clean(v.reflection,5000),next:clean(v.next,5000)}}return db}
let db=emptyDB(),storeOK=true,readFailure=false;
try{const raw=localStorage.getItem(STORAGE);if(raw)db=sanitize(JSON.parse(raw));else{localStorage.setItem(STORAGE,JSON.stringify(db))}}catch(e){storeOK=false;readFailure=true;console.warn('Local diary storage unavailable',e)}
let date=nowDate(),anchor=date,calendar=date.slice(0,7)+'-01',page='daily',period='week',tripOpen=false,tripDraft=blankTrip(date),newHabitName='',newHabitKind='check';
function entry(day=date){return db.entries[day]||freshEntry()}
function ensure(day=date){if(!db.entries[day])db.entries[day]=freshEntry();return db.entries[day]}
function hasEntry(e){return !!e&&(Object.values(e.values||{}).some(v=>v!==null&&v!==undefined)||Object.values(e.meals||{}).some(m=>m.time||m.food.trim())||typeof e.waterMl==='number'||['bedtime','wakeTime','course','mood','highlight','learning','tomorrow','note','workRemarks'].some(k=>!!e[k])||e.workHours!==null||e.weightKg!==null||e.noSpend||e.expenses.some(x=>x.amount!==null||x.note.trim())||e.supplements.some(x=>x.name.trim()||x.note.trim()))}
function currentTrip(day=date){return db.trips.find(t=>t.start<=day&&t.end>=day)}
function warn(txt){$('storageWarning').textContent=txt;$('storageWarning').hidden=false}
function save(){if(readFailure){warn('无法读取本机资料。为避免覆盖原有记录，当前修改仅暂存，建议先导出备份。');$('saveStatus').textContent='尚未保存';return false}try{localStorage.setItem(STORAGE,JSON.stringify(db));storeOK=true;$('storageWarning').hidden=true;$('saveStatus').textContent='已保存本机 ✓';window.dispatchEvent(new Event('diary-saved'));return true}catch(e){storeOK=false;warn('本机空间不足或浏览器禁止储存。记录尚未保存，请先到设置导出备份。');$('saveStatus').textContent='尚未保存';return false}}
function bounds(day,p){if(p==='week'){const start=shift(day,-((dt(day).getUTCDay()+6)%7));return [start,shift(start,6)]}if(p==='month'){const start=day.slice(0,7)+'-01';return [start,shift(monthShift(start,1),-1)]}return [day.slice(0,4)+'-01-01',day.slice(0,4)+'-12-31']}
function travelCount(from,to){let n=0;for(let d=from;d<=to;d=shift(d,1))n+=currentTrip(d)?1:0;return n}
function records(from,to){return Object.entries(db.entries).filter(([k,e])=>k>=from&&k<=to&&hasEntry(e)).sort(([a],[b])=>a.localeCompare(b))}
function inBed(b,w){if(!time(b)||!time(w))return null;const mins=t=>{const [h,m]=t.split(':').map(Number);return h*60+m};return ((mins(w)-mins(b)+1440)%1440)/60}
const attrs=(name,val)=>'data-field="'+esc(name)+'" value="'+esc(val??'')+'"';
const button=(action,label,extra='',cls='')=>'<button type="button" class="'+cls+'" data-action="'+action+'" '+extra+'>'+label+'</button>';
function field(label,name,value,placeholder='',kind='textarea',max=2000){return '<label class="field">'+esc(label)+(kind==='textarea'?'<textarea data-field="'+esc(name)+'" maxlength="'+max+'" rows="2" placeholder="'+esc(placeholder)+'">'+esc(value)+'</textarea>':'<input type="'+kind+'" '+attrs(name,value)+' placeholder="'+esc(placeholder)+'" maxlength="'+max+'">')+'</label>'}
function section(name,sub=''){return '<div class="section-title"><h2>'+name+'</h2><span>'+sub+'</span></div>'}
function dateBar(mode,s,title,sub=''){return '<div class="datebar">'+button('dateprev','‹','data-mode="'+mode+'" aria-label="上一日或上一期"')+'<div class="datewrap"><strong>'+esc(title)+'</strong>'+(sub?'<small>'+esc(sub)+'</small>':'')+(mode==='daily'?'<input type="date" aria-label="选择日期" data-field="date" min="'+MIN_DATE+'" max="'+MAX_DATE+'" value="'+esc(s)+'">':'')+'</div>'+button('datenext','›','data-mode="'+mode+'" aria-label="下一日或下一期"')+'</div>'}
function hero(eyebrow,title,sub){return '<section class="hero"><span class="eyebrow">'+eyebrow+'</span><h1>'+title+'</h1><p>'+sub+'</p></section>'}
let storyIndex=0;
function stories(t){
 const hour=new Date().getHours(),day=dt(date).getUTCDay();
 const plans=[['move',0,'运动',courses[day]],['growth',2,'学习','阅读与 AI'],['life',3,'生活','给自己一点时间'],['sleep',1,'睡眠','昨晚睡得好吗？']];
 if(t)plans.unshift(['journey',3,'旅行中',t.place]);
 const selected=t?0:hour<12||hour===16&&day===5?0:hour<17?1:hour<21?2:3;
 const slides=plans.slice(selected).concat(plans.slice(0,selected));
 return '<div class="stories"><div class="reel" aria-label="生活相册">'+slides.map(([key,img,label,title])=>{
 const group=baskets().find(g=>g.k===key);
 const text=key==='move'&&entry().course?entry().course:title;
 return button('story','<span class="scene photo'+img+'"></span><span class="copy"><small>'+label+'</small><strong>'+esc(text)+'</strong><span>'+(group?'去记录':key==='journey'?'记录三餐':'写日记')+'  ↗</span></span>','data-id="'+key+'"','slide')
 }).join('')+'</div><div class="indicators">'+slides.map(([,img,label],i)=>button('slideTo','<i></i>','aria-label="'+label+'" data-val="'+i+'" aria-pressed="'+(i===storyIndex)+'"')).join('')+'</div></div>';
}
function wireStories(){
 const el=document.querySelector('.reel');if(!el)return;
 storyIndex=Math.min(storyIndex,el.children.length-1);
 el.scrollLeft=storyIndex*el.clientWidth;
 el.onscroll=()=>{
 const x=Math.max(0,Math.min(el.children.length-1,Math.round(el.scrollLeft/el.clientWidth)));
 storyIndex=x;
 Array.from(el.children).forEach((child,i)=>{child.querySelector('.scene').style.setProperty('--pan',(el.scrollLeft/el.clientWidth-i)*12+'%')});
 document.querySelectorAll('.indicators button').forEach((b,i)=>b.setAttribute('aria-pressed',String(x===i)));
 };
 el.onscroll();
}
function trace(g){
 const start=bounds(date,'week')[0],values=Array.from({length:7},(_,i)=>g.hs.reduce((a,h)=>a+Number(entry(shift(start,i)).values[h.id]||0),0));
 return '<span class="trace" aria-label="本周有记录的天数 '+values.filter(Boolean).length+'">'+values.map((v,i)=>'<i style="height:'+(v?18+82*v/Math.max(...values):12)+'%;opacity:'+(v?1:.32)+'"></i>').join('')+'</span>';
}
let opened='',mealIndex=0;
function baskets(){
  const live=db.habits.filter(h=>h.active);
  return [['move','运动',0],['sleep','睡眠',1],['growth','学习',2],['life','生活',3],['custom','我的习惯',3]].map(([k,title,img])=>({
    k,title,img,hs:live.filter(h=>(h.id==='sleep'?'sleep':h.group==='health'?'move':h.group)===k)
  })).filter(g=>g.hs.length);
}
function brief(g,e){
  const total=g.hs.reduce((n,h)=>n+(Number(e.values[h.id])||0),0);
  if(g.k==='custom')return g.hs.filter(h=>positive(e.values[h.id])).length+' / '+g.hs.length;
  if(total)return fmt(total)+(g.k==='sleep'?' 小时':' 分钟');
  return g.k==='move'?(currentTrip()?'旅行中':courses[dt(date).getUTCDay()]):g.k==='sleep'?'昨晚':g.hs.map(h=>h.name.split(' /')[0]).join(' · ');
}
function panorama(kind,e){
 const v=e.values,minutes=k=>Number(v[k])||0;
 const total={move:minutes('gym')+minutes('practice'),sleep:minutes('sleep'),growth:minutes('reading')+minutes('ai'),life:minutes('house')+minutes('tv')}[kind];
 const mood=moods.findIndex(m=>m[0]===e.mood),rain=kind==='sky'&&mood===4;
 const night=kind==='sleep'||kind==='life'||(kind==='sky'&&mood===3);
 const palette=night?['#12183d','#7161ae','#484d86','#293565','#102345']:rain?['#436484','#aacaca','#62849a','#416a7f','#203b57']:kind==='growth'||(kind==='sky'&&mood===2)?['#007c80','#bce7c0','#61af9b','#227a79','#124551']:['#e3667e','#ffcf88','#ce7880','#824674','#392b58'];
 const [top,bottom,far,mid,near]=palette;
 const times=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
 const grad='vista'+kind;
 const head=kind==='sky'?(moods[mood]?.[2]||'今天的心情'):fmt(total)+(kind==='sleep'?' 小时':' 分钟');
 const moonX=kind==='sleep'?106+164*Math.min(total/12,1):268;
 const moonY=kind==='sleep'?68-39*Math.sin(Math.min(total/12,1)*Math.PI):32;
 let decor='';
 if(kind==='move'){
 const pos=25+272*total/(total+35);
 decor=`<path d="M-10 106H330" stroke="#faad92" stroke-width="3"/><path d="M0 114H320" stroke="#ffca91" stroke-width="1.4" stroke-dasharray="15 10"/>
 <g data-shift="" style="--ride:${pos}px" class="ride" transform="translate(${pos} 0)">
 <g fill="none" stroke-linejoin="round" stroke-linecap="round">
 ${[-14,14].map(x=>`<circle cx="${x}" cy="94" r="10" stroke="#ffc2b2" stroke-width="2"/><path class="spoke" style="transform-origin:${x}px 94px" d="M${x-8} 94h16M${x} 86v16" stroke="#ffedcf" opacity=".72"/>`).join('')}
 <path d="M-14 94L-6 81L0 94H-14M0 94L9 81H-6M14 94L8 76H13" stroke="#83fff1" stroke-width="2"/>
 <path d="M-7 78L3 83L0 92M-7 78L-10 88L-3 95" stroke="#231640" stroke-width="4"/>
 <path d="M-7 77L0 65" stroke="#56f9df" stroke-width="8"/>
 <path d="M0 65L3 74L11 76" stroke="#ffe0b4" stroke-width="3"/></g>
 <circle cx="3" cy="59" r="5" fill="#ffe0b4"/><path d="M-3 60Q-2 49 10 57L10 59Z" fill="#302150"/>
 <path d="M-17 73h-10m5 6h-14" stroke="#ffdfd2" stroke-linecap="round"/></g>`;
 }else if(kind==='growth'){
 const n=total?Math.min(10,Math.ceil(total/5)):0;
 decor=`<g transform="translate(235 91)"><ellipse cy="22" rx="42" ry="4" fill="#073547"/>
 <path data-shift="" d="M0 2 Q-5 -15 2 ${-6*n}" stroke="#8cf9ae" stroke-width="3" fill="none"/>
 ${times(10,i=>`<g data-shift="" opacity="${i<n?1:0}" transform="translate(0 ${-i*6}) scale(${i%2?-1:1} 1)"><g class="leaf" style="animation-delay:${i*.065}s"><path d="M0 0Q5 -20 29 -16Q23 3 0 0" fill="${i%2?'#89ed97':'#c8f880'}"/><path d="M0 0L21 -12" stroke="#56ba81"/></g></g>`)}
 <g data-shift="" opacity="${total>=30?1:0}" transform="translate(1 ${-6*n-4})"><g class="leaf" style="animation-delay:.65s">${times(7,i=>`<ellipse transform="rotate(${i*360/7})" cy="-8" rx="5" ry="8" fill="#ff99b8"/>`)}<circle r="6" fill="#ffdf75"/></g></g>
 <path d="M-19 1H19L14 22H-14Z" fill="#e97b56"/><rect x="-21" width="42" height="6" rx="2" fill="#ffc096"/></g>`;
 }else if(kind==='life'){
 decor=`<path d="M168 105V58L206 34L244 58V105Z" fill="#ac677c"/><path d="M159 61L206 29L251 61" stroke="#39234e" stroke-width="9" fill="none"/><path d="M225 40V21" stroke="#39234e" stroke-width="10"/>
 ${times(4,i=>`<circle class="smoke" style="animation-delay:-${i}s" cx="225" cy="17" r="4" fill="#ffe7cc"/>`)}
 <rect x="197" y="78" width="17" height="27" rx="2" fill="#482950"/>
 ${times(4,i=>`<rect data-shift="" x="${[176,219,176,219][i]}" y="${i<2?62:84}" width="14" height="13" rx="1" fill="${total>i*15?'#ffde87':'#382b56'}" class="${total>i*15?'light':''}" style="animation-delay:${.2*i}s"/>`)}`;
 }
 const weather=kind==='sky'&&mood===0?`<g fill="none" stroke-width="5">${['#ff7477','#ffc071','#ffe786','#8bebc1','#95caff'].map((color,i)=>`<path d="M${113+i*5} 95a${88-i*5} ${80-i*5} 0 0 1 ${176-10*i} 0" stroke="${color}" class="rainbow" pathLength="1"/>`).join('')}</g>`:'';
 const starCount=night?(kind==='sleep'?Math.min(44,Math.round(total*4)):24):0;
 const art=`<svg aria-hidden="true" viewBox="0 0 320 122" xmlns="http://www.w3.org/2000/svg">
 <defs><linearGradient id="${grad}" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>
 <rect width="320" height="122" fill="url(#${grad})"/>
 ${times(kind==='sleep'?44:starCount,i=>`<circle data-shift="" visibility="${i<starCount?'visible':'hidden'}" cx="${(i*137+17*i*i+12)%319}" cy="${(i*39+9)%67}" r="${i%3*.5+.6}" fill="#fffbc1" class="twinkle" style="animation-delay:-${i*.3}s"/>`)}
 ${weather}
 <g data-shift="" transform="translate(${moonX} ${moonY})"><g class="rise">
 ${night?'<path d="M-4 -17A18 18 0 1 0 17 5A16 16 0 0 1 -4 -17" fill="#fff5c4"/>':rain?'':'<circle r="24" fill="#ffdc9b" opacity=".25"/><circle r="16" fill="#fff5b1"/>'}
 </g></g>
 ${times(3,i=>`<g transform="translate(${[63,145,283][i]} ${[58,21,48][i]})"><path class="cloudDrift" style="animation-delay:-${i*2}s" d="M-25 0q1 -9 11 -7q5 -15 20 -4q12 -6 17 11Z" fill="white" opacity="${night?.16:.45}"/></g>`)}
 <path d="M0 74L44 53L78 68L117 41L145 65L188 47L235 75L281 53L320 64V122H0Z" fill="${far}"/>
 <path d="M0 67Q60 41 132 81T320 65V122H0Z" fill="${mid}"/>
 <path d="M0 80Q91 101 163 89T320 86V122H0Z" fill="${near}"/>
 ${times(10,i=>`<path transform="translate(${i<5?i*12:317-(i-5)*12} 94) scale(${1-(i%5)*.15})" d="M-11 0L0 -35L11 0Z" fill="${near}"/>`)}
 ${kind==='sleep'?times(13,i=>`<path class="twinkle" d="M${120+(i*43)%155} ${94+i*2}h${6+i%6*2}" stroke="#b7ccff" opacity=".55" style="animation-delay:-${i*.2}s"/>`): ''}
 ${rain?times(35,i=>`<path class="rain" style="animation-delay:-${(i*i*0.173+i*0.71)%1.2}s" d="M${(i*73+3*i*i)%320} 0l-3 8" stroke="#d5fcff"/>`):''}
 ${decor}</svg>`;
 return button('replay',art+'<b>'+esc(head)+'</b><span aria-hidden="true">↻</span>','aria-label="'+esc(head)+'，重播动画"','vista')
}
function plate(e){
 const [id,,label]=meals[mealIndex],m=e.meals[id]||{},noted=!!(m.food?.trim()||m.time);
 return `<div class="plating" style="--dish:${['#ffe9bc','#c9efdc','#dcd6ff','#ffd7d9'][mealIndex]}">
 <svg viewBox="0 0 120 86" aria-hidden="true">
 <ellipse cx="60" cy="46" rx="40" ry="39" fill="#352667" opacity=".12"/>
 <circle cx="60" cy="42" r="39" fill="#fff"/><circle cx="60" cy="42" r="32" fill="#f4f1ec" stroke="#d5d4ce"/>
 <path d="M10 14V73M5 14V30Q10 37 15 30V14M110 73V14Q100 21 105 44H110" stroke="#696370" stroke-width="3" fill="none" stroke-linecap="round"/>
 <g class="dishFood">
 ${['<rect x="36" y="20" width="46" height="45" rx="10" fill="#ba692c" transform="rotate(16 60 42)"/><path d="M42 43Q38 17 62 29Q81 22 80 44T57 57Q41 61 42 43" fill="white"/><circle cx="61" cy="41" r="11" fill="#ffb528"/>','<ellipse cx="47" cy="44" rx="16" ry="24" fill="white"/><path d="M60 25Q90 16 84 52L67 56Z" fill="#ff8e66"/><path d="M65 31l17 6m-16 2l15 6" stroke="#ffe4ce" stroke-width="3"/><circle cx="60" cy="60" r="10" fill="#69bb59"/><circle cx="75" cy="58" r="9" fill="#379863"/>','<circle cx="60" cy="42" r="28" fill="#bf693b"/><path d="M41 30Q71 45 79 30M39 40Q69 56 80 40M41 50Q67 67 77 50" stroke="#ffda86" stroke-width="5" fill="none"/><ellipse cx="64" cy="29" rx="11" ry="9" fill="#fff"/><circle cx="64" cy="29" r="6" fill="#f6b523"/>','<circle cx="61" cy="41" r="23" fill="#aa5c37"/><circle cx="61" cy="41" r="20" fill="#fc9eab"/><circle cx="61" cy="41" r="8" fill="#faf6f3"/><path d="M50 32l4 -3m12 1l5 3m-3 18l3 2m-19 -6l-4 2" stroke="white" stroke-width="3"/>'][mealIndex]}
 </g></svg><span>${label.replace('（选填）','')} <small id="dishStatus">${noted?'已记录 ✓':'待记录'}</small></span></div>`
}

function front(e,t){
 const list=baskets(), n=list.flatMap(g=>g.hs).length,start=bounds(date,'week')[0];
 const d=dt(date),done=db.habits.filter(h=>h.active&&positive(e.values[h.id])).length;
 return '<div class="welcome"><div class="hello"><h1>'+(date===nowDate()?'Teresa':short(date))+'</h1><div class="pick">'+long(date)+' · 星期'+weekdays[d.getUTCDay()]+' ⌄<input aria-label="选择日期" type="date" data-field="date" value="'+date+'" min="'+MIN_DATE+'" max="'+MAX_DATE+'"></div></div>'+
 (date!==nowDate()?button('today','今天','','returnDay'):'')+
 '<div class="dial" style="--pct:'+100*done/(n||1)+'%"><div><strong id="doneNumber">'+done+'</strong><small>已打卡 / '+n+'</small></div></div></div>'+
 stories(t)+'<div class="week">'+button('weekstep','‹','data-val="-7" aria-label="上周"')+Array.from({length:7},(_,i)=>{
 const s=shift(start,i);return button('openday','<small>'+weekdays[dt(s).getUTCDay()]+'</small><b>'+dt(s).getUTCDate()+'</b>','data-date="'+s+'" aria-label="'+long(s)+'" aria-pressed="'+(s===date)+'" '+(validDate(s)?'':'disabled'),hasEntry(db.entries[s])?'noted':'')}).join('')+button('weekstep','›','data-val="7" aria-label="下周"')+'</div>'+
 (t?travelHTML(t):'')+'<div class="photoGrid">'+list.map(g=>button('panel','<span class="marker m'+g.img+'">'+['↗','☾','✧','♡'][g.img]+'</span>'+trace(g)+'<span class="plus">'+(opened===g.k?'−':'+')+'</span><span class="caption"><b>'+g.title+'</b><small id="sum-'+g.k+'">'+esc(brief(g,e))+'</small></span>','data-id="'+g.k+'" aria-expanded="'+(opened===g.k)+'"','photoCard')).join('')+'</div>'+
 list.filter(g=>opened===g.k).map(g=>'<section class="card drawer" id="drawer">'+(g.k==='custom'?'':panorama(g.k,e))+g.hs.map(h=>habitHTML(h,e,t)).join('')+button('collapse','收起 ↑','','fold')+'</section>').join('');
}
function mealTabs(e){
 const [id,icon,label,hint]=meals[mealIndex],m=e.meals[id]||{};
 return section('饮食')+'<section class="card mealTabs"><div class="mealChoices">'+meals.map(([k,i,l],j)=>button('pickmeal',l.replace('（选填）',''),'data-val="'+j+'" aria-pressed="'+(mealIndex===j)+'"')).join('')+'</div>'+plate(e)+'<div class="meal"><div class="mealHead"><span>'+icon+' 用餐时间</span><label class="mealTime"><input aria-label="'+label+'时间" type="time" '+attrs('meal.'+id+'.time',m.time||'')+'></label></div>'+field('吃了什么？','meal.'+id+'.food',m.food||'',hint)+'</div></section>';
}
function dailyHTML(){const e=entry(),t=currentTrip();return front(e,t)+waterHTML(e)+mealTabs(e)+extraDailyHTML(e)+(t?'':travelHTML(t))+section('心情')+'<section class="card mood">'+panorama('sky',e)+'<div class="moodButtons">'+moods.map(m=>button('mood','<span>'+m[1]+'</span>'+m[2],'data-id="'+m[0]+'" aria-pressed="'+(e.mood===m[0])+'"',e.mood===m[0]?'chosen':'')).join('')+'</div>'+field('今天有什么特别或开心的事情？','highlight',e.highlight,'例如：跟朋友一起吃早餐。')+field('今天学到的一件事（选填）','learning',e.learning,'例如：学会一个 AI 技巧。')+field('明天想完成的一件事（选填）','tomorrow',e.tomorrow,'例如：整理衣橱一小格。')+field('感受 / Remarks','note',e.note,'今天想对自己说些什么？','textarea',5000)+'</section><div class="saveFooter">'+button('save','✓ 保存当天的记录','','primary')+'<p class="muted">自动保存到本机</p></div>'}
function travelHTML(t){return '<section class="travel"><div class="travelHead"><div class="tileIcon">✈️</div><div><strong>'+esc(t?'旅行中 · '+t.place:'旅行安排')+'</strong><small>'+esc(t?short(t.start)+' 至 '+short(t.end)+' · 运动目标暂停':'')+'</small></div>'+button('triptoggle',tripOpen?'关闭':'管理旅行')+'</div>'+(t?'<p>三餐、饮水、心情与旅行见闻可以照常记录。</p>'+(t.note?'<p>'+esc(t.note)+'</p>':''):'')+(tripOpen?'<div class="formbox"><h3>'+(tripDraft.id?'编辑旅行':'登记一段旅行')+'</h3>'+field('旅行地点','trip.place',tripDraft.place,'例如：贵州、冰岛','text',120)+'<div class="timegrid">'+field('开始日期','trip.start',tripDraft.start,'','date')+field('结束日期','trip.end',tripDraft.end,'','date')+'</div>'+field('旅行备注（选填）','trip.note',tripDraft.note,'旅行安排或旅程','textarea',500)+button('tripsave','保存旅行日期','','primary')+(db.trips.length?'<h3 style="margin-top:17px">已登记旅行</h3>'+db.trips.map(r=>'<div class="triprow"><div><b>'+esc(r.place)+'</b><small>'+esc(r.start)+' 至 '+esc(r.end)+'</small></div>'+button('tripedit','编辑','data-id="'+esc(r.id)+'"')+button('tripdelete','移除','data-id="'+esc(r.id)+'"','delete')+'</div>').join(''):'')+'</div>':'')+'</section>'}
function durationKeys(h){
 const hours=h.kind==='hours';
 const steps=hours?[.25,.5,1,h.id==='@work'?2:6]:h.id==='gym'?[5,15,30,60]:h.id==='practice'?[5,10,15,20]:h.id==='tv'?[15,30,60,120]:[5,10,15,30];
 return '<div class="timeKeys">'+[1,-1].map(sign=>steps.map(n=>{
 const label=(sign>0?'+':'−')+(hours&&n>=1?n+'小时':(hours?n*60:n)+'分');
 return button('quick',label,'data-id="'+esc(h.id)+'" data-val="'+(n*sign)+'" aria-label="'+esc(h.name)+(sign>0?'增加':'减少')+label.slice(1)+'"');
 }).join('')).join('')+'</div>'
}
function markDay(){
 document.querySelector('.week [aria-pressed=true]')?.classList.toggle('noted',hasEntry(entry()))
}
function setTimeValue(id,value){
 if(id==='@work'){
  const input=document.querySelector('[data-field="workHours"]');
  if(!input)return;
  input.value=String(Math.max(0,Math.min(24,Math.round(value*1e6)/1e6)));
  inputHandler(input);return
 }
 const h=db.habits.find(h=>h.id===id&&h.active&&h.kind!=='check');if(!h)return;
 const max=h.kind==='hours'?24:1440;
 const n=Math.max(0,Math.min(max,Math.round(value*1e6)/1e6));
 if(!Number.isFinite(n)||n===(entry().values[id]??0))return;
 const e=ensure();e.values[id]=n;save();
 const input=document.querySelector('[data-field="value.'+id+'"]');
 if(input)input.value=String(n);
 updateDone();markDay();syncArt(e);
}
function syncArt(e){
 const art=document.querySelector('#drawer .vista');if(!art)return;
 const tmp=document.createElement('template');tmp.innerHTML=panorama(opened,e);
 const next=tmp.content.firstElementChild;
 art.querySelector('b').textContent=next.querySelector('b').textContent;
 art.setAttribute('aria-label',next.getAttribute('aria-label'));
 const elements=art.querySelectorAll('[data-shift]');
 next.querySelectorAll('[data-shift]').forEach((el,i)=>{
  const dest=elements[i];if(!dest)return;
  for(const a of el.attributes)if(dest.getAttribute(a.name)!==a.value)dest.setAttribute(a.name,a.value)
 });
}
function setDrink(ml){
 const e=ensure();e.waterMl=ml;save();
 const input=document.querySelector('[data-field="waterMl"]');
 if(input)input.value=ml??'';
 $('waterLiters').innerHTML=liters(ml??0)+' <small>L</small>';flowWater();markDay();
}

function habitHTML(h,e,trip){const v=e.values[h.id];const unit=h.kind==='hours'?'小时':'分钟';const sport=['gym','practice'].includes(h.id);const rest=trip&&sport;const note=h.kind==='check'?'完成就打勾':rest?'旅行日 · 运动随意':h.goal>0?'参考目标 '+h.goal+' '+unit:'记录实际时长';
return '<div class="habit"><div class="habitMain"><div class="tileIcon '+esc(h.group)+'">'+esc(h.icon)+'</div><div class="habitName"><b>'+esc(h.name)+'</b><small>'+note+'</small></div>'+(h.kind==='check'?button('check',positive(v)?'✓':'','data-id="'+esc(h.id)+'" aria-label="'+esc(h.name)+'" aria-pressed="'+positive(v)+'"','checkmark '+(positive(v)?'on':'')):'<div class="unitInput"><input type="number" aria-label="'+esc(h.name)+'" data-field="value.'+esc(h.id)+'" min="0" max="'+(h.kind==='hours'?24:1440)+'" step="'+(h.kind==='hours'?'0.25':1)+'" inputmode="decimal" value="'+(typeof v==='number'?v:'')+'" placeholder="—"><span>'+unit+'</span></div>')+'</div>'+(h.kind==='check'?'':'<div class="habitExtra">'+(h.id==='gym'?'<input class="textinput" data-field="course" maxlength="100" placeholder="实际运动课程" value="'+esc(e.course)+'">':'')+durationKeys(h)+(h.id==='sleep'?'<div class="sleepbox"><div class="timegrid">'+field('昨晚几点睡','bedtime',e.bedtime,'','time')+field('今早几点起','wakeTime',e.wakeTime,'','time')+'</div><div class="sleepcalc" id="sleepcalc">'+sleepCalcHTML(e)+'</div><p class="muted" style="margin:7px 0 0">睡眠时长可以按实际睡着的时间填写。</p></div>':'')+'</div>')+'</div>'}
function sleepCalcHTML(e){const h=inBed(e.bedtime,e.wakeTime);return h===null?'':'<span>在床时长约 '+fmt(h)+' 小时</span>'+button('sleepcalc','填入时长')}
function waterScale(ml){return Math.max(2000,Math.ceil(ml/2000)*2000)}
function bottleLabel(ml){return '全天累计 · 刻度 '+waterScale(ml)/1000+' L'}
function scaleMarks(ml){
 const max=waterScale(ml);
 return Array.from({length:8},(_,i)=>'<path stroke="white" d="M116 '+(220-i*20)+'h-'+(i%2?14:7)+'"/>'+(i%2?'<text x="99" y="'+(223-i*20)+'">'+(i+1)*max/8+'</text>':'')).join('')
}
function waterHTML(e){
 const ml=e.waterMl??0;
 return `<section class="card water aqua">
 <div class="flask" aria-hidden="true">
 <svg viewBox="0 0 150 260" width="150" height="260">
 <defs>
 <linearGradient id="glass"><stop stop-color="#85d1ec" stop-opacity=".65"/><stop offset=".07" stop-color="#fff" stop-opacity=".6"/><stop offset=".19" stop-color="#d1f8ff" stop-opacity=".14"/><stop offset=".55" stop-color="#59adc9" stop-opacity=".04"/><stop offset=".83" stop-color="#6fcbff" stop-opacity=".24"/><stop offset=".94" stop-color="#fff" stop-opacity=".52"/><stop offset="1" stop-color="#80a9ff" stop-opacity=".1"/></linearGradient>
 <linearGradient id="ocean" x2="0" y2="1"><stop stop-color="#6cfff6"/><stop offset=".2" stop-color="#1bcce9"/><stop offset=".68" stop-color="#087ada"/><stop offset="1" stop-color="#113da5"/></linearGradient>
 <linearGradient id="jet"><stop stop-color="#37d5ff"/><stop offset=".35" stop-color="white"/><stop offset=".65" stop-color="#91f9ff"/><stop offset="1" stop-color="#13aafa"/></linearGradient>
 <radialGradient id="floor"><stop stop-color="#40c6ff" stop-opacity=".56"/><stop offset="1" stop-color="#188bfa" stop-opacity="0"/></radialGradient>
 <path id="bodyGlass" d="M50 29 Q75 24 100 29V42 C100 54 127 54 127 77 V222 Q127 242 110 244 Q75 249 40 244 Q23 242 23 222 V77 C23 54 50 54 50 42 Z"/>
 <clipPath id="insideGlass"><use href="#bodyGlass"/></clipPath>
 </defs>
 <ellipse cx="75" cy="245" rx="74" ry="15" fill="url(#floor)"/>
 <use href="#bodyGlass" fill="#073962" fill-opacity=".32" stroke="#bcf7ff" stroke-width="1.5"/>
 <g clip-path="url(#insideGlass)">
 <path id="liquid" fill="url(#ocean)"/><path id="surface" fill="#86ffff" fill-opacity=".69" stroke="#ddffff" stroke-width="1.2"/>
 <g id="air" stroke="white" fill="#c6ffff" fill-opacity=".34">${'<circle/>'.repeat(16)}</g>
 <ellipse cx="75" cy="239" rx="48" ry="6" fill="#a5eeff" opacity=".28"/>
 </g>
 <use href="#bodyGlass" fill="url(#glass)"/>
 <g stroke="#fff" fill="none" stroke-linecap="round">
 <path d="M34 178 V78 Q34 67 47 61" opacity=".64" stroke-width="3"/>
 <path d="M39 104 V80 M117 203V136" opacity=".5" stroke-width="1.5"/>
 <path d="M32 221 Q31 235 44 237" opacity=".8" stroke-width="3"/>
 </g>
 <g fill="white" font-size="10" font-weight="600" text-anchor="end" style="filter:drop-shadow(0 1px 1px #00467a)">
 <g id="mlScale">${scaleMarks(ml)}</g>
 </g>
 <g id="mlFlag" transform="translate(0 ${240-160*ml/waterScale(ml)})">
 <path fill="#07304f" stroke="#99f7ff" d="M7 -10H54L62 0L54 10H7Q2 10 2 5V-5Q2 -10 7 -10Z"/>
 <text id="flagValue" x="30" y="3.6" font-size="10" font-weight="700" text-anchor="middle" fill="white">${ml} ml</text>
 </g>
 <rect x="46" y="27" width="58" height="11" rx="5" fill="url(#glass)" stroke="#dfffff"/>
 <ellipse cx="75" cy="27" rx="29" ry="4" fill="#195274" stroke="#d7ffff" stroke-width="2"/>
 <path id="stream" fill="url(#jet)"/>
 <g id="drops" fill="#bfffff">${'<circle/>'.repeat(8)}</g>
 </svg></div>
 <div class="waterTop"><div class="aquaTitle">今日饮水 ${button('waterclear','清空')}</div>
 <strong id="waterLiters" aria-live="polite">${liters(ml)} <small>L</small></strong>
 <span id="bottleCount">${bottleLabel(ml)}</span>
 <div class="pourKeys">${[150,250,500,-250].map(n=>button('wateradd',(n>0?'+':'−')+Math.abs(n)+' ml','data-val="'+n+'"')).join('')}</div>
 <label>总量 <input type="number" aria-label="饮水量毫升" inputmode="numeric" min="0" max="20000" step="1" placeholder="0" data-field="waterMl" value="${e.waterMl??''}"> ml</label></div></section>`
}
let stopWater,waterDay='',shownMl=0;
function flowWater(){
 stopWater?.();
 const path=document.querySelector('#liquid');if(!path)return;
 const goal=entry().waterMl??0;
 if(waterDay!==date)shownMl=goal;
 waterDay=date;
 const from=shownMl,delta=goal-from,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const surface=$('surface'),jet=$('stream'),air=$('air').children,drops=$('drops').children;
 const scale=waterScale(goal);
 $('bottleCount').textContent=bottleLabel(goal);
 $('mlScale').innerHTML=scaleMarks(goal);
 const flag=$('mlFlag'),amount=$('flagValue');
 let frame,last=-100,start=performance.now(),visible=true;
 const attr=(el,name,v)=>el.setAttribute(name,v),sin=Math.sin;
 function bead(el,x,y,r){attr(el,'cx',x);attr(el,'cy',y);attr(el,'r',Math.max(0,r))}
 function draw(now){
  if(!visible||document.hidden)return;
  if(!reduce)frame=requestAnimationFrame(draw);
  if(now-last<33)return;last=now;
  const t=reduce?3:Math.max(0,(now-start)/1000),p=Math.min(1,Math.max(0,(t-(delta>0?.16:0))/.92));
  shownMl=from+delta*p*p*(3-2*p);
  if(p===1)shownMl=goal;
  const fill=Math.min(1,shownMl/scale);
  attr(flag,'transform','translate(0 '+(240-160*fill)+')');
  const label=Math.round(shownMl)+' ml';
  if(amount.textContent!==label)amount.textContent=label;
  const level=240-160*fill,force=delta&&!reduce?Math.min(1,t*6)*Math.exp(-3*Math.max(0,t-.83)):0;
  const radius=Math.min(1,fill*18);
  let front='',back='';
  for(let i=0;i<=32;i++){
   const x=21+i*108/32,h=level+radius*((1.4+force*4)*sin(i*.23+4*t)+(.6+force*2)*sin(i*.43-6*t)+force*4*Math.exp(-((i-16)**2)/12));
   const rim=radius*4*Math.sqrt(1-(i/16-1)**2);
   front+=(i?'L':'M')+x+' '+(h+rim).toFixed(2);
   back='L'+x+' '+(h-rim).toFixed(2)+back;
  }
  attr(path,'d',fill?front+'L129 249H21Z':'');attr(surface,'d',fill?front+back+'Z':'');
  const pouring=delta>0&&t<1.1&&!reduce;
  const y=Math.min(level+2,t*1450),w=Math.max(0,Math.min(5,5*t*12,(1.1-t)*32));
  attr(jet,'d',pouring?'M'+(75-w)+' 0 Q'+(73-w)+' '+y/2+' 72 '+y+'h6Q'+(77+w)+' '+y/2+' '+(75+w)+' 0Z':'');
  for(let i=0;i<air.length;i++){
   const a=(t*(.22+.12*(i%4))+i*.618)%1;
   bead(air[i],40+i*29%70+3*sin(i+t*4),238-a*(238-level),fill?Math.min(1,fill*12)*(.6+i%3*.6)*sin(a*Math.PI):0);
  }
  for(let i=0;i<drops.length;i++){
   const a=(t*2.3+i*.37)%1;
   bead(drops[i],75+(i%2?1:-1)*a*(18+i*3),level-(68+i*6)*a*(1-a),pouring&&t>.16?1.8*(1-a):0);
  }
 }
 function restart(){cancelAnimationFrame(frame);last=-100;draw(performance.now())}
 const ob=typeof IntersectionObserver==='function'?new IntersectionObserver(([o])=>{visible=o.isIntersecting;restart()}):null;
 ob?.observe(path.ownerSVGElement);document.addEventListener('visibilitychange',restart);
 stopWater=()=>{ob?.disconnect();cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',restart);if(!visible)shownMl=goal};
 restart();
}

function mealHTML(e){return section('每日饮食记录','时间与食物 · 选填')+'<section class="card">'+meals.map(([id,icon,label,hint])=>{const m=e.meals[id]||{time:'',food:''};return '<div class="meal"><div class="mealHead"><span class="tileIcon">'+icon+'</span><strong>'+label+'</strong><label class="mealTime">用餐时间<input aria-label="'+label+'时间" type="time" '+attrs('meal.'+id+'.time',m.time)+'></label></div>'+field('吃了什么？','meal.'+id+'.food',m.food,hint)+'</div>'}).join('')+'</section>'}
function miniScene(key,e){
 let art='';
 if(key==='work'){
 const minutes=Math.round((e.workHours||0)*60);
 art=`<circle cx="21" cy="21" r="17" fill="#e0d8ff" stroke="#6d51af" stroke-width="2"/><g stroke="#493679" stroke-width="3" stroke-linecap="round"><path d="M21 21V11" transform="rotate(${minutes/2} 21 21)"/><path d="M21 21V8" stroke="#db6084" transform="rotate(${minutes*6} 21 21)"/></g>`;
 }else if(key==='weight'){
 art=`<rect x="3" y="5" width="36" height="32" rx="9" fill="#c1eee5"/><path d="M9 20a12 12 0 0 1 24 0" fill="white" stroke="#397469"/><path d="M21 20v-10" stroke="#d85b66" stroke-width="2.5" transform="rotate(${e.weightKg?Math.min(80,e.weightKg-70):-80} 21 20)"/><circle cx="21" cy="20" r="2.5" fill="#397469"/>`;
 }else if(key==='expense'){
 art='<path d="M6 19H36V37H6Z" fill="#6655a5"/>'+Array.from({length:Math.min(5,e.expenses.filter(x=>x.amount>0).length)},(_,i)=>`<ellipse cx="21" cy="${20-i*3.5}" rx="11" ry="4" fill="#ffd567" stroke="#cc762f"/>`).join('')+'<rect x="3" y="21" width="36" height="17" rx="5" fill="#9683e5"/><circle cx="31" cy="29" r="3" fill="#ffe197"/>';
 }else{
 art='<rect x="9" y="10" width="24" height="28" rx="6" fill="#a7e0c8"/><rect x="11" y="4" width="20" height="7" rx="2" fill="#417763"/>'+Array.from({length:Math.min(6,e.supplements.filter(x=>x.taken).length)},(_,i)=>`<path d="M${13+9*(i%2)} ${33-7*Math.floor(i/2)}l4 -2" stroke="white" stroke-width="4" stroke-linecap="round"/>`).join('');
 }
 return '<svg class="tinyArt" aria-hidden="true" width="42" height="42" viewBox="0 0 42 42">'+art+'</svg>'
}
function extraCard(id,icon,title,subtitle,body,open=false){return '<details class="card extraCard" '+(open?'open':'')+' data-extra="'+id+'"><summary>'+miniScene(id,entry())+'<span class="extraTitle"><b>'+title+'</b><small id="summary-'+id+'">'+esc(subtitle)+'</small></span><span class="expandMark" aria-hidden="true">⌄</span></summary><div class="extraBody">'+body+'</div></details>'}
function numberField(label,name,val,min,max,step,placeholder){return '<label class="field">'+esc(label)+'<input type="number" inputmode="decimal" min="'+min+'" max="'+max+'" step="'+step+'" '+attrs(name,val)+' placeholder="'+esc(placeholder)+'"></label>'}
function expenseItem(x,i){return '<div class="extraItem"><div class="itemHead"><b>开销 '+(i+1)+'</b>'+button('expenseRemove','移除','data-id="'+esc(x.id)+'"','textRemove')+'</div><div class="timegrid"><label class="field">类别<select data-field="expense.'+esc(x.id)+'.category">'+expenseCats.map(c=>'<option value="'+esc(c)+'" '+(x.category===c?'selected':'')+'>'+esc(c)+'</option>').join('')+'</select></label>'+numberField('金额（RM）','expense.'+x.id+'.amount',x.amount,0,100000000,'0.01','0.00')+'</div>'+field('说明（选填）','expense.'+x.id+'.note',x.note,'例如：买早餐 / 家用品','text',250)+'</div>'}
function supplementItem(x,i){return '<div class="extraItem"><div class="itemHead"><b>保健品 '+(i+1)+'</b>'+button('suppRemove','移除','data-id="'+esc(x.id)+'"','textRemove')+'</div>'+field('名称','supp.'+x.id+'.name',x.name,'输入保健品名称','text',100)+'<div class="suppCheck"><label><input type="checkbox" data-field="supp.'+esc(x.id)+'.taken" '+(x.taken?'checked':'')+'> 今天有吃</label></div>'+field('份量 / 时间 / 备注（选填）','supp.'+x.id+'.note',x.note,'按实际情况填写','text',250)+'</div>'}
function recentSupps(e){const result=[];for(const [,past] of Object.entries(db.entries).sort(([a],[b])=>b.localeCompare(a))){for(const x of past.supplements){let name=x.name.trim();if(name&&!result.includes(name)&&!e.supplements.some(y=>y.name.trim()===name))result.push(name);if(result.length>=8)return result}}return result}
function extraDailyHTML(e){const totals=expenseTotal(e),cnt=e.supplements.filter(x=>x.taken&&x.name.trim()).length,recent=recentSupps(e);return section('更多记录')+
extraCard('work','💼','工作时间与 Remarks',e.workHours===null?(e.workRemarks?'已写工作备注':'可记录工作时数与进展'):fmt(e.workHours)+' 小时',numberField('今天工作了多少小时？','workHours',e.workHours,0,24,'0.25','例如 2.5')+durationKeys({id:'@work',kind:'hours',name:'工作'})+field('工作 Remarks','workRemarks',e.workRemarks,'例如：跟进客户、完成贷款文件、遇到的问题或收获','textarea',5000),e.workHours!==null||!!e.workRemarks)+
extraCard('weight','⚖️','体重记录',e.weightKg===null?'每周记一两次也可以':fmt(e.weightKg)+' kg',numberField('体重（kg）','weightKg',e.weightKg,1,500,'0.1','例如 62.0')+'<p class="muted">按自己的节奏记录，不必每天称重。看一段时间的变化，不评价好坏。</p>',e.weightKg!==null)+
extraCard('expense','💳','每日开销',hasSpend(e)?'RM '+money(totals):e.noSpend?'今天没有开销':'按类别或总额记录', '<div class="extraTotal"><span>当天合计</span><strong id="expenseTotal">RM '+money(totals)+'</strong></div><label class="suppCheck"><input type="checkbox" data-field="noSpend" '+(e.noSpend?'checked':'')+'> 今天没有开销（可选）</label>'+e.expenses.map(expenseItem).join('')+button('expenseAdd','＋ 添加一笔开销','','secondary')+'<p class="muted">可以把同一类的开销合在一起，不必每笔小钱都记。</p>',e.expenses.length>0||e.noSpend)+
extraCard('supp','🌿','保健品记录',cnt?cnt+' 项已吃':'按实际打勾 · 不要求每天填写',(recent.length?'<div class="quick recentSupps">'+recent.map(n=>button('suppReuse','＋ '+esc(n),'data-name="'+esc(n)+'"')).join('')+'</div>':'')+e.supplements.map(supplementItem).join('')+button('suppAdd','＋ 添加保健品','','secondary')+'<p class="muted">只记录自己实际吃过的保健品；不设强制目标。</p>',e.supplements.length>0)}
function refreshExtraSummary(e){let a=$('summary-work');if(a)a.textContent=e.workHours===null?(e.workRemarks?'已写工作备注':'可记录工作时数与进展'):fmt(e.workHours)+' 小时';a=$('summary-weight');if(a)a.textContent=e.weightKg===null?'每周记一两次也可以':fmt(e.weightKg)+' kg';a=$('summary-expense');if(a)a.textContent=hasSpend(e)?'RM '+money(expenseTotal(e)):e.noSpend?'今天没有开销':'按类别或总额记录';a=$('expenseTotal');if(a)a.textContent='RM '+money(expenseTotal(e));a=$('summary-supp');if(a){let n=e.supplements.filter(x=>x.taken&&x.name.trim()).length;a.textContent=n?n+' 项已吃':'按实际打勾 · 不要求每天填写'}}
function extraStats(rows){const works=rows.filter(([,e])=>e.workHours!==null),workSum=works.reduce((a,[,e])=>a+e.workHours,0),weights=rows.filter(([,e])=>e.weightKg!==null),first=weights[0],last=weights[weights.length-1],spend=rows.filter(([,e])=>hasSpend(e)||e.noSpend),total=spend.reduce((a,[,e])=>a+expenseTotal(e),0),cats=expenseCats.map(c=>[c,spend.reduce((a,[,e])=>a+e.expenses.filter(x=>x.category===c).reduce((v,x)=>v+(x.amount??0),0),0)]).filter(([,n])=>n>0),supp=new Map();let suppDays=0;
for(const [,e] of rows){const names=new Set(e.supplements.filter(x=>x.taken&&x.name.trim()).map(x=>x.name.trim()));if(names.size)suppDays++;for(const n of names)supp.set(n,(supp.get(n)||0)+1)}
const delta=weights.length>1?Number((last[1].weightKg-first[1].weightKg).toFixed(1)):null,notes=rows.filter(([,e])=>e.workRemarks||e.highlight||e.learning||e.note).reverse(),rv=db.reviews[reviewKey()]||{reflection:'',next:''};
return section('工作、健康与开销','仅统计已填写资料')+'<div class="metrics">'+metric('💼','工作时间',works.length?fmt(workSum):'—','小时',works.length+' 天已填写')+metric('💳','记录开销',spend.length?money(total):'—','RM',spend.length+' 天已填写','expenseMetric')+metric('⚖️','最近体重',last?fmt(last[1].weightKg):'—','kg',last?short(last[0])+' · '+weights.length+' 次记录':'没有体重记录')+metric('🌿','保健品',suppDays||'—','天','有记录已吃的日期')+'</div>'+
section('开销分类')+'<section class="card simpleList">'+(cats.length?cats.map(([c,n])=>'<div><span>'+esc(c)+'</span><strong>RM '+money(n)+'</strong></div>').join(''):'<div class="muted">'+(spend.length?'已记录开销为 RM 0.00':'暂无开销记录')+'</div>')+'<div><span>已填写日平均开销</span><strong>'+(spend.length?'RM '+money(total/spend.length):'—')+'</strong></div></section>'+
section('体重趋势')+'<section class="card simpleList"><div><span>第一次记录'+(first?' · '+short(first[0]):'')+'</span><strong>'+(first?fmt(first[1].weightKg)+' kg':'—')+'</strong></div><div><span>本期平均</span><strong>'+(weights.length?fmt(weights.reduce((a,[,e])=>a+e.weightKg,0)/weights.length)+' kg':'—')+'</strong></div><div><span>最后与第一次的差</span><strong>'+(delta===null?'需要至少两次记录':(delta>0?'+':'')+fmt(delta)+' kg')+'</strong></div></section>'+
section('保健品回顾')+'<section class="card simpleList">'+(supp.size?Array.from(supp).sort((a,b)=>b[1]-a[1]).map(([name,n])=>'<div><span>'+esc(name)+'</span><strong>'+n+' 天</strong></div>').join(''):'<div class="muted">暂无已吃保健品记录</div>')+'</section>'+
section('本期总结','自动汇总以上实际记录')+'<section class="card settingsCard"><h3>给自己一个温柔的回顾</h3><p>本期共有 '+rows.length+' 天记录，包含 '+works.length+' 天的工作时间、'+spend.length+' 天的开销记录及 '+weights.length+' 次体重记录。空白不算零；没有打卡也不代表没有进步。</p>'+field('这一期做得好的地方 / 感受','review.reflection',rv.reflection,'例如：开始持续学习 AI、留时间给自己','textarea',5000)+field('下一期想调整的一件事','review.next',rv.next,'例如：晚上睡前少看一集戏','textarea',5000)+'</section>'+
(notes.length?'<details class="card extraCard notesReview"><summary><span class="tileIcon">📝</span><span class="extraTitle"><b>回看工作与日记备注</b><small>'+notes.length+' 天有文字记录</small></span><span class="expandMark">⌄</span></summary><div class="extraBody">'+notes.map(([d,e])=>'<div class="noteReview"><b>'+long(d)+'</b>'+[['工作 Remarks',e.workRemarks],['值得记住的事',e.highlight],['学习收获',e.learning],['日记感受',e.note]].filter(([,v])=>v).map(([label,v])=>'<p><strong>'+label+'：</strong>'+esc(v)+'</p>').join('')+button('openday','查看当天','data-date="'+d+'"','linkbtn')+'</div>').join('')+'</div></details>':'')}
function metric(icon,title,v,unit,sub,cls=''){return '<div class="metric '+cls+'"><span>'+icon+' '+title+'</span><strong>'+v+' <small>'+unit+'</small></strong><p>'+sub+'</p></div>'}
function statsHTML(){const [from,to]=bounds(anchor,period),rows=records(from,to),sum=id=>rows.reduce((a,[,e])=>a+(typeof e.values[id]==='number'?e.values[id]:0),0),cnt=id=>rows.filter(([,e])=>positive(e.values[id])).length,waterRows=rows.filter(([,e])=>typeof e.waterMl==='number'),waterSum=waterRows.reduce((a,[,e])=>a+e.waterMl,0),sleepRows=rows.filter(([,e])=>typeof e.values.sleep==='number'),travelDays=travelCount(from,to),range=period==='year'?from.slice(0,4)+'年':period==='month'?from.slice(0,4)+'年'+Number(from.slice(5,7))+'月':short(from)+' – '+short(to);const empty=rows.length===0;
return hero('回顾与成长','我的生活统计','看见自己的努力，也给休息留个位置。')+'<div class="segmented">'+[['week','每周'],['month','每月'],['year','每年']].map(([p,l])=>button('period',l,'data-id="'+p+'"',period===p?'active':'')).join('')+'</div>'+dateBar('stats',anchor,range,from+' 至 '+to)+(travelDays?'<section class="travel"><div class="travelHead"><div class="tileIcon">✈️</div><div><strong>旅行日 '+travelDays+' 天</strong><small>旅行期间不设运动目标；实际运动照常累计</small></div></div></section>':'')+(empty?'<div class="card empty"><h3>这段时间还没有打卡记录</h3><p>填写真实记录后，统计会自动更新。</p></div>':'')+'<div class="metrics">'+metric('🧘','运动合计',empty?'—':fmt((sum('gym')+sum('practice'))/60),'小时',rows.filter(([,e])=>positive(e.values.gym)||positive(e.values.practice)).length+' 天运动','emph')+metric('🌙','平均睡眠',sleepRows.length?fmt(sum('sleep')/sleepRows.length):'—','小时',sleepRows.length+' 晚已记录')+metric('💡','AI 学习',empty?'—':fmt(sum('ai')/60),'小时',cnt('ai')+' 天')+metric('📖','阅读',empty?'—':fmt(sum('reading')/60),'小时',cnt('reading')+' 天')+metric('💧','饮水总量',waterRows.length?liters(waterSum):'—','L',waterRows.length+' 天已记录','waterMetric')+metric('💧','日均饮水',waterRows.length?liters(Math.round(waterSum/waterRows.length)):'—','L','只统计已填写日期','waterMetric')+'</div>'+section('各项活动',rows.length+' 天有记录')+'<section class="card">'+db.habits.filter(h=>h.active||rows.some(([,e])=>e.values[h.id]!=null)).map(h=>'<div class="statLine"><div class="tileIcon '+esc(h.group)+'">'+esc(h.icon)+'</div><div><b>'+esc(h.name)+'</b><small>'+cnt(h.id)+' 天有完成'+(travelDays&&['gym','practice'].includes(h.id)?' · 旅行不计目标':'')+'</small></div><strong>'+(h.kind==='check'?cnt(h.id)+' 天':h.kind==='hours'?fmt(sum(h.id))+' 小时':hrs(sum(h.id)))+'</strong></div>').join('')+'</section>'+section('餐食回顾')+'<section class="card simpleList">'+meals.map(([id,icon,l])=>'<div><span>'+icon+' '+l+'</span><strong>'+rows.filter(([,e])=>e.meals[id]?.time||e.meals[id]?.food?.trim()).length+' 天</strong></div>').join('')+'</section>'+section('心情回顾')+'<section class="card simpleList">'+moods.map(m=>'<div><span>'+m[1]+' '+m[2]+'</span><strong>'+rows.filter(([,e])=>e.mood===m[0]).length+' 天</strong></div>').join('')+'</section>'+extraStats(rows)}
function calendarHTML(){const c=calendar,first=dt(c),pad=(first.getUTCDay()+6)%7,last=dt(shift(monthShift(c,1),-1)).getUTCDate(),monthEnd=shift(monthShift(c,1),-1),trips=db.trips.filter(t=>t.start<=monthEnd&&t.end>=c),rows=records(c,monthEnd).reverse();return hero('生活足迹','我的日历','点选任何一天，可以查看或补填。')+dateBar('calendar',c,c.slice(0,4)+'年'+Number(c.slice(5,7))+'月')+'<section class="card calendar"><div class="calendarGrid">'+['一','二','三','四','五','六','日'].map(d=>'<div class="weekday">'+d+'</div>').join('')+'<div></div>'.repeat(pad)+Array.from({length:last},(_,i)=>{const s=shift(c,i),e=entry(s),t=currentTrip(s),mark=t?'✈':moods.find(m=>m[0]===e.mood)?.[1]||(hasEntry(e)?'●':'');return button('openday','<b>'+(i+1)+'</b><span>'+mark+'</span>','data-date="'+s+'" aria-label="'+s+'"','calDay '+(hasEntry(e)?'recorded ':'')+(t?'travelday ':'')+(s===nowDate()?'current':''))}).join('')+'</div><div class="legend"><span><i></i>已记录</span><span><i class="blue"></i>旅行</span><span><i class="out"></i>今天</span></div></section>'+(trips.length?section('本月旅行')+trips.map(t=>'<button class="card journalRow" data-action="openday" data-date="'+(t.start<c?c:t.start)+'"><div><b>✈️ '+esc(t.place)+'</b><p>'+esc(t.start)+' 至 '+esc(t.end)+'</p></div><span>查看</span></button>').join(''):'')+section('本月记录',rows.length+' 天')+(rows.length?rows.map(([s,e])=>'<button class="card journalRow" data-action="openday" data-date="'+s+'"><div><b>'+short(s)+' · 星期'+weekdays[dt(s).getUTCDay()]+'</b><p>'+esc(e.highlight||e.learning||e.note||meals.map(m=>e.meals[m[0]]?.food).filter(Boolean).join(' · ')||(typeof e.waterMl==='number'?'饮水 '+liters(e.waterMl)+' L':Object.values(e.values).filter(positive).length+' 项活动'))+'</p></div><span>'+(moods.find(m=>m[0]===e.mood)?.[1]||'查看')+'</span></button>').join(''):'<section class="card empty"><p>这个月还没有记录。</p></section>')}
function settingsHTML(){return hero('适合我的节奏','自订我的日记','习惯可调整，资料保存在本机。')+section('管理习惯','隐藏不会删除旧记录')+'<section class="card">'+db.habits.map(h=>'<div class="manageRow"><div class="manageTop"><input data-field="habitname.'+esc(h.id)+'" maxlength="60" aria-label="习惯名称" value="'+esc(h.name)+'">'+button('togglehabit','<i></i>','data-id="'+esc(h.id)+'" aria-label="'+esc(h.name)+'显示状态" aria-pressed="'+h.active+'"','switch '+(h.active?'on':''))+'</div>'+(h.kind==='check'?'':'<label class="target">目标 <input type="number" min="0" max="'+(h.kind==='hours'?24:1440)+'" data-field="habitgoal.'+esc(h.id)+'" value="'+h.goal+'"> '+(h.kind==='hours'?'小时':'分钟')+' <span>（0 = 不设目标）</span></label>')+'</div>').join('')+'</section><section class="card settingsCard" style="margin-top:13px"><h3>添加习惯</h3>'+field('习惯名称','newHabitName',newHabitName,'例如：练英文','text',60)+'<label class="field">记录方式<select data-field="newHabitKind">'+[['check','完成打勾'],['minutes','记录分钟'],['hours','记录小时']].map(([v,l])=>'<option value="'+v+'" '+(newHabitKind===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label>'+button('addhabit','添加习惯','','primary')+'</section>'+section('数据与备份')+'<section class="card settingsCard"><h3>本机保存，不必登录</h3><p>默认只在这个设备保存。启用下方私人云端同步后，资料将通过你的同步密码上传至自己的 Cloudflare D1 数据库。删除 App 或更换手机前请先备份。</p>'+button('export','导出备份 JSON','','secondary')+button('import','恢复备份 JSON','','secondary')+button('csv','导出 Excel / Google Sheet（CSV）','','secondary')+'<p>请定期把备份储存在手机的「文件」或你自己的云盘。恢复备份会替换本机全部日记，请先备份。</p></section>'+section('iPhone 安装')+'<section class="card settingsCard"><h3>加入主画面</h3><p>首次使用网络，在 Safari 打开这个网址，按分享按钮，选择「加入主画面」，再按「加入」。回到主画面点 App，等待顶部显示「离线已就绪」后，再开始正式填写。</p><p>Safari 和主画面 App 的记录可能分开，请固定使用主画面图标。若显示未就绪，请先联网重新打开。</p></section>'}
function render(scroll=false){
 const expanded=Array.from(document.querySelectorAll('details[open][data-extra]'),x=>x.dataset.extra);
 const prev=$('view').dataset.screen;
 $('view').dataset.screen=page;
 document.querySelectorAll('.nav button').forEach(b=>{b.classList.toggle('active',b.dataset.page===page);b.setAttribute('aria-current',b.dataset.page===page?'page':'false')});$('view').innerHTML=page==='daily'?dailyHTML():page==='stats'?statsHTML():page==='calendar'?calendarHTML():settingsHTML()+(window.cloudDiary?.html()||'');if(!scroll)document.querySelectorAll('details[data-extra]').forEach(x=>{if(expanded.includes(x.dataset.extra))x.open=true});
 wireStories();flowWater();window.cloudDiary?.refresh();
 if(prev!==page||scroll)pulse($('view'),'arrive');
 if(scroll)window.scrollTo(0,0)}
function setPage(p){if(!['daily','stats','calendar','settings'].includes(p))return;if(p==='stats')anchor=date;if(p==='calendar')calendar=date.slice(0,7)+'-01';tripOpen=false;page=p;render(true)}
function chooseDay(s){if(!validDate(s))return;date=s;storyIndex=0;tripOpen=false;tripDraft=blankTrip(s);page='daily';render(true)}
function updateDone(){for(const g of baskets()){const el=$('sum-'+g.k);if(el){el.textContent=brief(g,entry());const bars=el.closest?.("button")?.querySelector(".trace");if(bars)bars.outerHTML=trace(g)}}
 const dial=document.querySelector('.dial');if(dial)dial.style.setProperty('--pct',100*db.habits.filter(h=>h.active&&positive(entry().values[h.id])).length/(db.habits.filter(h=>h.active).length||1)+'%');
 const node=$('doneNumber');if(node)node.textContent=db.habits.filter(h=>h.active&&positive(entry().values[h.id])).length}
function inputHandler(el){const f=el.dataset.field;if(!f)return;const v=el.value;if(f==='date'){if(validDate(v))chooseDay(v);return}if(f.startsWith('trip.')){tripDraft[f.slice(5)]=clean(v,500);return}if(f==='newHabitName'){newHabitName=clean(v,60);return}if(f==='newHabitKind'){newHabitKind=v;return}if(f.startsWith('habitname.')){const h=db.habits.find(x=>x.id===f.slice(10));if(h){h.name=clean(v,60);save()}return}if(f.startsWith('habitgoal.')){const h=db.habits.find(x=>x.id===f.slice(10));if(h){h.goal=num(Number(v),h.kind==='hours'?24:1440)||0;save()}return}
if(f.startsWith('review.')){const key=reviewKey(),k=f.slice(7);if(!['reflection','next'].includes(k))return;if(!db.reviews[key])db.reviews[key]={reflection:'',next:''};db.reviews[key][k]=clean(v,5000);save();return}
const e=ensure();
if(f==='workHours')e.workHours=v===''?null:num(Number(v),24);
else if(f==='workRemarks')e.workRemarks=clean(v,5000);
else if(f==='weightKg')e.weightKg=v===''||Number(v)<=0?null:num(Number(v),500);
else if(f==='noSpend'){e.noSpend=el.checked;if(e.noSpend&&hasSpend(e)){e.noSpend=false;el.checked=false;alert('已填写开销金额，当天不能同时标为无开销。')}}
else if(f.startsWith('expense.')){const [,id,k]=f.split('.'),x=e.expenses.find(x=>x.id===id);if(!x)return;if(k==='amount'){x.amount=v===''?null:num(Number(v),100000000);if(x.amount!==null&&x.amount>0){e.noSpend=false;const cb=document.querySelector('[data-field="noSpend"]');if(cb)cb.checked=false}}else if(k==='category'&&expenseCats.includes(v))x.category=v;else if(k==='note')x.note=clean(v,250);else return}
else if(f.startsWith('supp.')){const [,id,k]=f.split('.'),x=e.supplements.find(x=>x.id===id);if(!x)return;if(k==='taken')x.taken=el.checked;else if(k==='name')x.name=clean(v,100);else if(k==='note')x.note=clean(v,250);else return}
else if(f.startsWith('value.')){const id=f.slice(6),h=db.habits.find(x=>x.id===id);if(!h)return;e.values[id]=v===''?null:num(Number(v),h.kind==='hours'?24:1440);updateDone()}
else if(f.startsWith('meal.')){const [,m,k]=f.split('.');if(!meals.some(x=>x[0]===m)||!['time','food'].includes(k))return;if(!e.meals[m])e.meals[m]={time:'',food:''};e.meals[m][k]=k==='time'?time(v):clean(v)}
else if(f==='waterMl'){e.waterMl=v===''?null:num(Math.round(Number(v)),20000);if($('waterLiters'))$('waterLiters').innerHTML=(typeof e.waterMl==='number'?liters(e.waterMl):'0')+' <small>L</small>';flowWater()}
else if(['bedtime','wakeTime'].includes(f)){e[f]=time(v);if($('sleepcalc'))$('sleepcalc').innerHTML=sleepCalcHTML(e)}
else if(['course','highlight','note','learning','tomorrow'].includes(f))e[f]=clean(v,f==='course'?100:5000);else return;
refreshExtraSummary(e);save();
markDay();if(f.startsWith('value.'))syncArt(e)
if(f.startsWith('meal.')){const m=e.meals[meals[mealIndex][0]],status=$('dishStatus');if(status&&m){const text=m.food?.trim()||m.time?'已记录 ✓':'待记录';if(status.textContent!==text){status.textContent=text;pulse(status,'bounce')}}}
if(['workHours','weightKg'].includes(f)||f.endsWith('.amount')||f.endsWith('.taken')){
 const key=f==='workHours'?'work':f==='weightKg'?'weight':f.endsWith('.amount')?'expense':'supp';
 const spark=document.querySelector('[data-extra="'+key+'"] .tinyArt');if(spark)spark.outerHTML=miniScene(key,e)
}
}
function download(name,content,type){const u=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function backup(){download('快乐成长日记_备份_'+nowDate()+'.json',JSON.stringify(db,null,2),'application/json;charset=utf-8')}
function csv(){const quote=v=>{let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};const dates=new Set(Object.keys(db.entries));for(const t of db.trips)for(let day=t.start;day<=t.end;day=shift(day,1))dates.add(day);const head=['日期',...db.habits.map(h=>h.name+(h.kind==='hours'?'（小时）':h.kind==='minutes'?'（分钟）':'')),'实际课程','饮水量（ml）','饮水量（L）','昨晚睡觉','今早起床',...meals.flatMap(m=>[m[2]+'时间',m[2]+'食物']),'工作小时','工作 Remarks','体重 kg','开销合计 RM','开销明细','保健品','心情','特别的事','学习收获','明日事项','备注','旅行地点','旅行开始','旅行结束','旅行备注'];const lines=[head,...Array.from(dates).sort().map(day=>{const e=entry(day),t=currentTrip(day);return[day,...db.habits.map(h=>typeof e.values[h.id]==='boolean'?(e.values[h.id]?'完成':'未完成'):e.values[h.id]??''),e.course,e.waterMl??'',typeof e.waterMl==='number'?liters(e.waterMl):'',e.bedtime,e.wakeTime,...meals.flatMap(m=>[e.meals[m[0]]?.time||'',e.meals[m[0]]?.food||'']),e.workHours??'',e.workRemarks,e.weightKg??'',hasSpend(e)||e.noSpend?expenseTotal(e):'',e.expenses.filter(x=>x.amount!==null||x.note).map(x=>x.category+' '+(x.amount===null?'':'RM '+money(x.amount))+' '+x.note).join('；'),e.supplements.filter(x=>x.name.trim()).map(x=>x.name+' '+(x.taken?'已吃':'未勾选')+' '+x.note).join('；'),moods.find(m=>m[0]===e.mood)?.[2]||'',e.highlight,e.learning,e.tomorrow,e.note,t?.place||'',t?.start||'',t?.end||'',t?.note||'']})].map(r=>r.map(quote).join(',')).join('\r\n');download('快乐成长日记_'+nowDate()+'.csv','\ufeff'+lines,'text/csv;charset=utf-8')}
document.addEventListener('input',ev=>{if(ev.target instanceof HTMLElement&&ev.target.matches('input,textarea,select')&&ev.target.dataset.field)inputHandler(ev.target)});
document.addEventListener('change',ev=>{if(ev.target instanceof HTMLElement&&ev.target.matches('input[type=date],input[type=time],input[type=checkbox],select')&&ev.target.dataset.field)inputHandler(ev.target)});
document.addEventListener('click',ev=>{const b=ev.target.closest('button[data-action]');if(!b||b.disabled)return;const a=b.dataset.action,id=b.dataset.id;let e;
switch(a){
case 'replay':{const svg=b.querySelector('svg');svg.replaceWith(svg.cloneNode(true));return}
case 'slideTo':{const reel=document.querySelector('.reel');reel.scrollTo({left:reel.clientWidth*Number(b.dataset.val),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});return}
case 'story':{const group=baskets().find(g=>g.k===id);if(group){opened=id;render()}
 document.querySelector(group?'#drawer':id==='journey'?'.mealTabs':'.mood')?.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});return}
case 'weekstep':chooseDay(inRange(shift(date,+b.dataset.val)));return;
case 'pickmeal':mealIndex=+b.dataset.val;render();return;
case 'panel':opened=opened===id?'':id;render();$('drawer')?.scrollIntoView({block:'nearest'});return;
case 'collapse':opened='';render();document.querySelector('.photoGrid')?.scrollIntoView({block:'nearest'});return;
case 'nav':setPage(b.dataset.page);return;
case 'today':chooseDay(nowDate());return;
case 'openday':chooseDay(b.dataset.date);return;
case 'dateprev':case 'datenext':{const n=a==='dateprev'?-1:1,mode=b.dataset.mode;if(mode==='daily')chooseDay(inRange(shift(date,n)));else if(mode==='calendar'){calendar=inRange(monthShift(calendar,n)).slice(0,7)+'-01';render()}else{anchor=inRange(period==='week'?shift(anchor,n*7):monthShift(anchor,n*(period==='month'?1:12)));render()}return}
case 'period':period=id;render();return;
case 'trip toggle':return;
case 'triptoggle':tripOpen=!tripOpen;tripDraft=blankTrip(date);render();return;
case 'tripedit':{const t=db.trips.find(x=>x.id===id);if(t){tripDraft={...t};tripOpen=true;render()}return}
case 'tripsave':{if(!validDate(tripDraft.start)||!validDate(tripDraft.end)||tripDraft.start>tripDraft.end){alert('请填写正确的旅行开始与结束日期。');return}if((+dt(tripDraft.end)-+dt(tripDraft.start))/86400000>365){alert('一次旅行最多登记 366 天，请分段填写。');return}if(!tripDraft.id&&db.trips.length>=100){alert('最多可保存 100 段旅行。');return}const t={...tripDraft,id:tripDraft.id||makeId('trip'),place:clean(tripDraft.place,120).trim()||'旅行'};db.trips=[...db.trips.filter(x=>x.id!==t.id),t].sort((a,b)=>a.start.localeCompare(b.start));tripOpen=false;tripDraft=blankTrip(date);save();render();return}
case 'tripdelete':if(confirm('移除这段旅行安排？已填写的日记不会删除。')){db.trips=db.trips.filter(t=>t.id!==id);tripDraft=blankTrip(date);save();render()}return;
case 'quick':setTimeValue(id,Number((id==='@work'?entry().workHours:entry().values[id])||0)+Number(b.dataset.val));return;
case 'check':e=ensure();e.values[id]=!positive(e.values[id]);break;
case 'sleepcalc':e=entry();{const h=inBed(e.bedtime,e.wakeTime);if(h!==null)setTimeValue('sleep',Math.round(h*100)/100)}return;
case 'mood':e=ensure();e.mood=e.mood===id?'':id;break;
case 'wateradd':setDrink(Math.max(0,Math.min(20000,(entry().waterMl??0)+Number(b.dataset.val))));return;
case 'waterclear':if(!confirm('清空这一天的饮水量？'))return;setDrink(null);return;
case 'expenseAdd':e=ensure();if(e.expenses.length>=100){alert('每天最多 100 笔开销。');return}e.expenses.push({id:makeId('expense'),category:'其他',amount:null,note:''});break;
case 'expenseRemove':e=ensure();if(!confirm('移除这一笔开销？'))return;e.expenses=e.expenses.filter(x=>x.id!==id);break;
case 'suppAdd':case 'suppReuse':e=ensure();if(e.supplements.length>=50){alert('每天最多 50 项保健品。');return}e.supplements.push({id:makeId('supp'),name:a==='suppReuse'?clean(b.dataset.name,100):'',taken:a==='suppReuse',note:''});break;
case 'suppRemove':e=ensure();if(!confirm('移除这一项保健品记录？'))return;e.supplements=e.supplements.filter(x=>x.id!==id);break;
case 'save':if(save()){$('saveStatus').textContent='已保存本机 ✓';alert('当天的记录已保存。')}return;
case 'togglehabit':{const h=db.habits.find(h=>h.id===id);if(h)h.active=!h.active;break}
case 'addhabit':{if(!newHabitName.trim()){alert('请输入习惯名称。');return}if(db.habits.length>=40){alert('最多可以添加 40 项习惯。');return}db.habits.push({id:makeId('custom'),name:newHabitName.trim(),kind:newHabitKind,goal:0,group:'custom',icon:'🌱',active:true});newHabitName='';newHabitKind='check';break}
case 'export':backup();return;
case 'csv':csv();return;
case 'import':$('backupFile').click();return;
default:return;
}save();render();
 if(['quick','check','mood'].includes(a)&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
 const target=document.querySelector(a==='wateradd'?'.waterTop':a==='mood'?'.chosen':'.drawer .selected');
 if(target){const rect=target.getBoundingClientRect();
 for(let i=0;i<16;i++){const star=document.createElement('i'),angle=i*2.4,r=32+Math.random()*48;
 star.className='spark';star.style.cssText='left:'+(rect.x+rect.width/2)+'px;top:'+(rect.y+rect.height/2)+'px;background:hsl('+(170+i*9)+',95%,68%)';document.body.appendChild(star);
 star.animate([{transform:'scale(.3)'},{opacity:1,offset:.3},{transform:'translate('+r*Math.cos(angle)+'px,'+(r*Math.sin(angle)-24)+'px) scale(0)',opacity:0}],{duration:650,easing:'ease-out'}).onfinish=()=>star.remove()}}
 }
 if(a==='mood')pulse(document.querySelector('.chosen span'),'bounce');
 if(a==='wateradd')pulse($('waterLiters'),'splash');
 if(['quick','check','sleepcalc'].includes(a)){pulse(document.querySelector('.dial'),'bounce');pulse(document.querySelector('.drawer .selected'),'bounce')}
});
function pulse(el,name){if(!el||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
el.animate(name==='arrive'?[{opacity:.35,transform:'translateY(7px)'},{opacity:1,transform:'none'}]:[{transform:'scale(.92)'},{transform:'scale(1.12) rotate(-3deg)'},{transform:'none'}],{duration:340,easing:'ease-out'})}

$('backupFile').addEventListener('change',async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;if(file.size>10000000){alert('备份文件太大。');return}try{const incoming=sanitize(JSON.parse(await file.text()));if(!confirm('将用这个备份替换本机全部记录。确定恢复吗？'))return;localStorage.setItem(STORAGE,JSON.stringify(incoming));db=incoming;readFailure=false;storeOK=true;save();render(true);alert('备份已恢复。')}catch(err){alert('恢复失败：'+(err.message||'文件不正确'))}});
window.addEventListener('storage',event=>{if(event.key===STORAGE&&event.newValue){try{db=sanitize(JSON.parse(event.newValue));render()}catch(_){}}});
if(readFailure)warn('本机资料无法读取或储存。请不要直接覆盖资料，可先在设置恢复已有备份。');
render();
if('serviceWorker' in navigator&&window.isSecureContext){(async()=>{try{await navigator.serviceWorker.register('./sw.js',{scope:'./'});await navigator.serviceWorker.ready;const cache=await caches.open('happy-life-cloud-v8');const files=['./index.html','./app.js','./cloud-sync.js','./styles.css'];const checks=await Promise.all(files.map(path=>cache.match(new URL(path,document.baseURI).href)));$('readyStatus').textContent=checks.every(Boolean)?'离线已就绪':'请联网后重新打开';}catch(e){$('readyStatus').textContent='离线准备失败 · 请重开';console.warn(e)}})()}else $('readyStatus').textContent='当前浏览器未支持离线';

