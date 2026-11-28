const ctx=document.getElementById('c').getContext('2d');
let elapsed=0, running=true, previous=null;
const sheets=Array.from({length:6},(_,i)=>{
 const sheet=new Image(); sheet.src='frames-'+String(i+1).padStart(2,'0')+'.jpg'; return sheet;
});
function draw(now){
 requestAnimationFrame(draw);
 if(active!=='demo'||!data){previous=null;return}
 const duration=data.rows.length/30;
 if(previous!==null && running)elapsed=(elapsed+Math.min((now-previous)/1000,.15))%duration;
 previous=now;
 const t=elapsed, i=Math.min(data.rows.length-1,Math.floor(t*30));
 renderFrame(ctx,i);
 seek.value=t;clock.textContent=t.toFixed(1)+" / "+duration.toFixed(1)+" с";play.textContent=running?"Пауза":"Продолжить";if(data.event!==null && i>=data.event)fireDemo();
}
function renderFrame(ctx,i){const t=i/30;
 const frame=Math.min(108,Math.floor(t*15)), sheet=sheets[Math.floor(frame/20)];
 if(!sheet.complete||!sheet.naturalWidth)return;
 ctx.drawImage(sheet,frame%5*680,Math.floor(frame%20/5)*372,680,372,0,0,848,464);
ctx.save();ctx.scale(2,2);ctx.beginPath();for(const [x,y] of demoZone())ctx.lineTo(x,y);ctx.closePath();ctx.fillStyle='#ffc23425';ctx.fill();ctx.strokeStyle='#ffcd4c';ctx.stroke();for(const [id,[x,y,r,b],s,inside] of classified[i]){ctx.strokeStyle=s>=Number(seconds.value)?'#ff5957':inside?'#ffd366':'#6ee4da';ctx.strokeRect(x,y,r-x,b-y);let txt='0'+id+'  '+(inside?s.toFixed(1)+' с':'проезд');ctx.font='bold 8px sans-serif';ctx.fillStyle='#142022';ctx.fillRect(x,Math.max(0,y-12),ctx.measureText(txt).width+6,12);ctx.fillStyle=ctx.strokeStyle;ctx.fillText(txt,x+3,Math.max(9,y-3))}ctx.restore();
}
