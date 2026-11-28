function streetEvidence(time){
 if(active!=='street'||time<125/24)return;
 showEvent({id:'street-125',image:'kz-street-event.jpg',label:'Госномер KZ: 427 KZA · регион 20 · остановка с 2,17 с · фиксация 5,21 с · порог 3 с'});
}
plateVideo.addEventListener('timeupdate',()=>streetEvidence(plateVideo.currentTime));
