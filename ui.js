const root=document.documentElement;
const themeButton=document.querySelector('#theme');
function switchTheme(value){
 root.dataset.theme=value;
 themeButton.textContent=value==='light'?'☾  Тёмная':'☀  Светлая';
 themeButton.setAttribute('aria-label','Переключить тему: '+themeButton.textContent);
}
switchTheme(localStorage.getItem('yz.theme')||'dark');
themeButton.onclick=()=>{
 const value=root.dataset.theme==='light'?'dark':'light';
 switchTheme(value);localStorage.setItem('yz.theme',value);
};
let currentView='monitor';
function renderView(){
 const panel=document.querySelector('#alternate'),body=document.querySelector('#viewBody');
 document.querySelector('#monitor').hidden=currentView!=='monitor';
 panel.hidden=currentView==='monitor';
 if(panel.hidden)return;
 body.replaceChildren();
 const analytics=currentView==='analytics';
 viewTitle.textContent=analytics?'Аналитика сеанса':'Архив сеанса';
 if(analytics){
  for(const label of ['На проверке','Подтверждено','Отклонено']){
   const count=[...entries.values()].filter(x=>x.state===label).length;
   const row=document.createElement('div');row.className='metric';
   const bar=document.createElement('progress');bar.max=Math.max(1,entries.size);bar.value=count;
   row.append(label+' · '+count,bar);body.append(row);
  }
 }else{
  for(const row of [...entries.values()].reverse()){
   const item=document.createElement('article');item.textContent=[row.camera,row.detail,row.state].join('  ·  ');const open=document.createElement("button");open.textContent="Карточка";open.onclick=()=>openProof(row);item.append(" ",open);body.append(item);
  }
  if(!entries.size)body.textContent='За этот сеанс событий пока нет.';
 }
}
document.querySelectorAll('[data-view]').forEach(button=>button.onclick=()=>{
 currentView=button.dataset.view;
 document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('on',b===button));renderView();
});
new MutationObserver(renderView).observe(cntOpen,{childList:true});
