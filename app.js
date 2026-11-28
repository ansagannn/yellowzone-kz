let active='demo',data,token=0,eventKey='';
const sources=JSON.parse(localStorage.getItem('yz.sources')||'[]');
function menu(){cntCam.textContent=sources.length+2;cams.replaceChildren();for(const cam of [{id:'demo',name:'Камера 01 · Демо'},{id:'street',name:'Камера 03 · Жёлтая линия KZ'},...sources]){const b=document.createElement('button');b.textContent=cam.name;b.classList.toggle('selected',cam.id===active);b.onclick=()=>select(cam);cams.append(b)}}
function showEvent(ev){const key=ev?active+'-'+ev.id:'demo-132';if(eventKey===key)return;eventKey=key;recordEvent(key,ev);card.hidden=false;empty.hidden=true;photo.src=ev?ev.image:'event.jpg';meta.textContent=ev?ev.label:'Камера 01 · 00:04,40 · порог 3 с';decision.textContent=localStorage.getItem('yz.'+key)||'На проверке'}
function review(s){if(eventKey){localStorage.setItem('yz.'+eventKey,s);decision.textContent=s;entries.get(eventKey).state=s;updateReport()}}
yes.onclick=()=>review('Подтверждено');no.onclick=()=>review('Отклонено');
async function select(cam){const seq=++token;active=cam.id;eventKey='';card.hidden=true;empty.hidden=false;nameCam.textContent=cam.name;menu();const isPlate=active==='street';
plateVideo.hidden=!isPlate;document.querySelector('.rulebar').hidden=isPlate;
document.querySelector('.controls').hidden=isPlate;
if(isPlate){c.hidden=true;live.hidden=true;jump.hidden=true;mode.textContent='Симуляция · распознавание номера';plateVideo.currentTime=0;plateVideo.play().catch(()=>{});return}
plateVideo.pause();syncControls();const demo=active==='demo';c.hidden=!demo;live.hidden=demo;play.hidden=seek.hidden=!demo;jump.hidden=!demo;clock.textContent='';live.removeAttribute('src');if(demo){mode.textContent='Демо · повтор';running=true;return}while(seq===token){try{const res=await fetch(cam.url+'/frame',{cache:'no-store',signal:AbortSignal.timeout(6000)});if(!res.ok)throw Error();const f=await res.json();if(seq!==token)return;live.src=f.image;mode.textContent='В эфире';if(f.event)showEvent(f.event)}catch{if(seq!==token)return;mode.textContent='Нет связи со шлюзом';live.removeAttribute('src')}await new Promise(r=>setTimeout(r,220))}}
add.onclick=()=>dlg.showModal();form.onsubmit=e=>{e.preventDefault();const url=new URL(gateway.value);if(url.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(url.hostname)){gateway.setCustomValidity('Требуется HTTPS');gateway.reportValidity();return}const cam={id:crypto.randomUUID(),name:titleBox.value.trim(),url:url.href.replace(/\/$/,'')};sources.push(cam);localStorage.setItem('yz.sources',JSON.stringify(sources));dlg.close();form.reset();select(cam)};gateway.oninput=()=>gateway.setCustomValidity('');
const entries=new Map();
function recordEvent(key,ev){
 if(!entries.has(key))entries.set(key,{camera:nameCam.textContent,image:ev?.image||'event.jpg',detail:ev?ev.label:'00:04,40 · ID 01 · порог 3 с',state:localStorage.getItem('yz.'+key)||'На проверке'});
 updateReport();
}
function updateReport(){
 cntEvents.textContent=entries.size;
 cntOpen.textContent=[...entries.values()].filter(x=>x.state==='На проверке').length;
 historyPanel.replaceChildren();
 for(const [key,row] of [...entries].reverse()){
   if(key===eventKey)continue;
   const line=document.createElement('p');line.textContent=[row.camera,row.detail,row.state].join(' · ');historyPanel.append(line);
 }
}
const historyPanel=document.getElementById('history');
report.onclick=()=>{
 const rows=[['Камера','Событие','Решение'],...[...entries.values()].map(e=>[e.camera,e.detail,e.state])];
 const csv=rows.map(row=>row.map(x=>'"'+String(x).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(';')).join('\r\n');
 const url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='YellowZone-'+new Date().toISOString().slice(0,10)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
};
play.onclick=()=>running=!running;
seek.oninput=()=>{elapsed=Number(seek.value);previous=null};
jump.onclick=()=>{if(data && data.event!==null){elapsed=data.event/30+.01;previous=null;running=false}};
menu();
fetch('tracks.json').then(r=>r.json()).then(x=>{data=x;syncControls();recalculate();requestAnimationFrame(draw)}).catch(()=>{mode.textContent='Ошибка загрузки записи'});
