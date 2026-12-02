const PRIVATE_ORIGIN='https://ntutbmweb-private.ntutbmweb-private.workers.dev';
let unlockedWindow;
document.getElementById('unlock-private').addEventListener('click',()=>{
  unlockedWindow=window.open(`${PRIVATE_ORIGIN}/checklist/`,'ntutbmweb-unlocked');
  if(!unlockedWindow)document.getElementById('unlock-note').textContent='請允許開啟登入視窗，或使用下方私人版連結登入後匯入核對備份。';
});
window.addEventListener('message',event=>{
  if(event.origin!==PRIVATE_ORIGIN||event.source!==unlockedWindow||event.data?.type!=='ntutbm-checklist-ready')return;
  const state=localStorage.getItem('ntutbmweb:v1');
  if(state)unlockedWindow.postMessage({type:'ntutbm-checklist-transfer',state:JSON.parse(state)},PRIVATE_ORIGIN);
});
