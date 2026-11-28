let classified=[],draft=[],fresh=true,background,ruleVersion='',emitted=false;
const pref=id=>JSON.parse(localStorage.getItem('yz.rule.'+id)||'{}');
const defaults=()=>[...data.line,...data.line.slice().reverse().map(([x,y])=>[x,y-44])];
function demoZone(){return pref('demo').zone||defaults()}
function syncControls(){
 seconds.value=pref(active).seconds||3;
 ruleStatus.textContent=active==='demo'?'':'Изменения применяются через файл настроек шлюза';
 if(active==='demo'&&data)recalculate();
}
function contains([x,y],zone){
 let inside=false;
 for(let i=0,j=zone.length-1;i<zone.length;j=i++){
  const [a,b]=zone[i],[u,v]=zone[j];
  if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)inside=!inside;
 }
 return inside;
}
function recalculate(){
 const zone=demoZone(),threshold=Number(seconds.value),starts=new Map();
 data.event=null;emitted=false;
 ruleVersion=JSON.stringify([threshold,pref('demo').zone||'default']);
 classified=data.rows.map((row,i)=>{
  const seen=new Set();
  const result=row.map(([id,box,s])=>{
   seen.add(id);
   const [x,,r,b]=box,inside=contains([x+.56*(r-x),b],zone);
   if(!inside)starts.delete(id);else if(!starts.has(id))starts.set(id,i);
   const duration=inside?Math.min(s,(i-starts.get(id))/30):0;
   if(data.event===null&&duration>=threshold)data.event=i;
   return [id,box,duration,inside];
  });
  for(const id of starts.keys())if(!seen.has(id))starts.delete(id);
  return result;
 });
 jump.disabled=data.event===null;
 jump.textContent=data.event===null?'Событий по правилу нет':'К событию · '+(data.event/30).toFixed(2)+' с';
}
function fireDemo(){
 if(emitted)return;
 const i=data.event,frame=Math.floor(i/2),sheet=sheets[Math.floor(frame/20)];
 if(!sheet.complete||!sheet.naturalWidth)return;
 const shot=document.createElement('canvas');shot.width=848;shot.height=464;
 renderFrame(shot.getContext('2d'),i);
 const vehicle=classified[i].find(x=>x[2]>=Number(seconds.value));
 showEvent({id:ruleVersion,image:shot.toDataURL('image/jpeg',.84),label:'ID '+vehicle[0]+' · начало '+(i/30-vehicle[2]).toFixed(2)+' с · фиксация '+(i/30).toFixed(2)+' с · порог '+seconds.value+' с'});
 emitted=true;
}
function applySettings(changes){
 const settings={...pref(active),...changes};
 localStorage.setItem('yz.rule.'+active,JSON.stringify(settings));
 if(active==='demo'){
  elapsed=0;previous=null;running=true;eventKey='';card.hidden=true;empty.hidden=false;updateReport();recalculate();
 }else{
  const cfg={seconds:Number(seconds.value)};
  if(settings.zone)cfg.zone=settings.zone.map(([x,y])=>[x/424,y/232]);
  const url=URL.createObjectURL(new Blob([JSON.stringify(cfg)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='camera-rule.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  ruleStatus.textContent='Поместите camera-rule.json рядом с обновлённым gateway.py и перезапустите шлюз';
 }
}
seconds.onchange=()=>applySettings({seconds:Number(seconds.value)});
function paintDraft(){
 const g=zoneCanvas.getContext('2d');g.drawImage(background,0,0,848,464);
 if(!draft.length)return;
 g.beginPath();for(const [x,y] of draft)g.lineTo(2*x,2*y);g.closePath();
 g.fillStyle='#ffc40035';g.fill();g.strokeStyle='#ffd238';g.lineWidth=3;g.stroke();
 for(const [x,y] of draft){g.beginPath();g.arc(2*x,2*y,3,0,7);g.fillStyle='#ffcf24';g.fill()}
}
editZone.onclick=()=>{
 const demo=active==='demo';
 if(demo?!data:!live.naturalWidth){ruleStatus.textContent='Дождитесь кадра камеры';return}
 background=document.createElement('canvas');background.width=848;background.height=464;
 if(demo){
  const frame=Math.min(108,Math.floor(elapsed*15)),sheet=sheets[Math.floor(frame/20)];
  if(!sheet.naturalWidth)return;
  background.getContext('2d').drawImage(sheet,frame%5*680,Math.floor(frame%20/5)*372,680,372,0,0,848,464);
 }else background.getContext('2d').drawImage(live,0,0,848,464);
 draft=[...(demo?demoZone():pref(active).zone||[])];fresh=true;zoneMsg.textContent='';zoneDialog.showModal();paintDraft();
};
zoneCanvas.onclick=e=>{
 const rect=zoneCanvas.getBoundingClientRect();
 if(fresh){draft=[];fresh=false}
 draft.push([Math.round(424*(e.clientX-rect.left)/rect.width),Math.round(232*(e.clientY-rect.top)/rect.height)]);paintDraft();
};
undoPoint.onclick=()=>{draft.pop();fresh=false;paintDraft()};
resetZone.onclick=()=>{draft=active==='demo'?defaults():[];fresh=true;paintDraft()};
saveZone.onclick=()=>{
 const area=draft.reduce((sum,[x,y],i)=>{const [u,v]=draft[(i+1)%draft.length];return sum+x*v-u*y},0);
 if(draft.length<3||Math.abs(area)<40){zoneMsg.textContent='Выделите область минимум тремя точками';return}
 applySettings({zone:draft});zoneDialog.close();
};
function openProof(row){
 if(!row)return;proofImage.src=row.image;proofCamera.textContent='Камера: '+row.camera;
 proofDetail.textContent=row.detail;proofDecision.textContent='Решение оператора: '+row.state;evidence.showModal();
}
printCurrent.onclick=()=>openProof(entries.get(eventKey));
