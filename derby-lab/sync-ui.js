(()=>{
'use strict';const $=id=>document.getElementById(id),key='derby-collector-v1';let config=null;
const box=document.createElement('details');box.className='journal-cloud';box.innerHTML=`<summary>Send records to my teacher</summary><p>After connecting, each saved experiment and final choice is sent to your teacher's Google Sheet. Your browser keeps a copy until delivery is confirmed.</p><label>Teacher collection URL<input id="cloud-url" type="url" placeholder="https://script.google.com/macros/s/…/exec"></label><label>Class submission code<input id="cloud-code" type="password" maxlength="80" autocomplete="off"></label><button id="cloud-connect" class="button secondary">Connect & send saved record</button><button id="cloud-disconnect" class="button secondary">Disconnect</button><button id="cloud-retry" class="button secondary">Retry delivery</button><p id="cloud-state" role="status" aria-live="polite"></p><a id="cloud-manual" hidden target="_blank" rel="noopener">Open collection page for file submission ↗</a>`;
$('experiment-notebook').querySelector('.journal-actions').before(box);
const visible=document.createElement('p');visible.id='cloud-visible';visible.setAttribute('role','status');$('experiment-notebook').querySelector('.journal-heading').after(visible);
if(location.protocol==='file:'||DerbyJournal.temporary()){
 box.hidden=true;
 visible.textContent='Use Download record for teacher to hand in your notebook.';
 return;
}
const states={ready:'Teacher connected. Future saved tests will be sent to this teacher.',local:'Saved on this browser only. Teacher connection is not configured.',pending:'Saved on this browser. Waiting to send…',sending:'Sending to your teacher…',retrying:'No receipt yet. Your browser copy is safe; retrying…',failed:'Delivery is not confirmed. Check your connection and press Retry delivery, or submit the downloaded file.',received:'Teacher received this saved version.'};
function status(state,receipt){const message=DerbyJournal.temporary()?'Download a copy before leaving this page.':states[state]+(state==='received'?' Receipt: '+receipt.slice(0,12):'');$('cloud-state').textContent=message;visible.textContent=message;}
let frame=null;const queue=new ExperimentSync.Queue({status,uuid:ExperimentRecords.id,send(item){if(frame)frame.remove();frame=document.createElement('iframe');frame.name='experiment-upload-'+item.id;frame.title='Sending experiment record';frame.hidden=true;document.body.append(frame);const form=document.createElement('form');form.method='POST';form.action=item.endpoint;form.target=frame.name;form.hidden=true;for(const [name,value] of Object.entries({raw:item.raw,code:item.code,request:item.id,returnOrigin:location.origin})){const input=document.createElement('input');input.type='hidden';input.name=name;input.value=value;form.append(input);}document.body.append(form);form.submit();form.remove();}});
window.addEventListener('message',e=>queue.acknowledge(e.origin,e.data));
window.addEventListener('online',()=>queue.retry());
window.addEventListener('derby-notebook-saved',e=>queue.enqueue(e.detail));
function forgetConnection(){
 queue.clearSession();
 config=null;
 if(frame){frame.remove();frame=null;}
 $('cloud-url').value=$('cloud-code').value='';
 $('cloud-manual').hidden=true;
 $('cloud-manual').removeAttribute('href');
 box.open=false;
}
window.addEventListener('derby-notebook-cleared',forgetConnection);
function current(){
 const raw=localStorage.getItem('derby-experiments-v1');
 if(raw)queue.enqueue(ExperimentRecords.parse(raw));
}
function apply(c){
 // Re-read exactly the current notebook. A previous session's pending
 // upload must not be flushed to a newly selected destination.
 forgetConnection();
 if(!c)return;
 queue.configure(c);
 config=c;
 $('cloud-url').value=c.endpoint;
 $('cloud-code').value=c.code;
 $('cloud-manual').hidden=false;
 $('cloud-manual').href=c.endpoint;
 status('ready');
 current();
}
try{
 const hash=new URLSearchParams(location.hash.slice(1));
 if(hash.has('collector')){
  const proposed={endpoint:ExperimentSync.endpoint(hash.get('collector')),code:hash.get('code')||''};
  $('cloud-url').value=proposed.endpoint;$('cloud-code').value=proposed.code;
  box.open=true;status('local');
  $('cloud-state').textContent='Teacher connection link loaded. Check the collection URL, then press Connect to start sending.';
  history.replaceState(null,'',location.pathname+location.search);
 }else{
  const saved=JSON.parse(localStorage.getItem(key)||'null');
  if(saved)apply(saved);else status('local');
 }
}catch{status('local');}
$('cloud-connect').onclick=()=>{
 try{
  const c={endpoint:ExperimentSync.endpoint($('cloud-url').value.trim()),code:$('cloud-code').value};
  if(!c.code.trim())throw Error('Enter your class submission code.');
  localStorage.setItem(key,JSON.stringify(c));
  apply(c);box.open=true;
 }catch(e){$('cloud-state').textContent=e.message;}
};
$('cloud-disconnect').onclick=()=>{
 try{localStorage.removeItem(key);forgetConnection();}
 catch(e){$('cloud-state').textContent=e.message;}
};
$('cloud-retry').onclick=()=>{
 if(!config){box.open=true;return;}
 try{if(!queue.pending)current();queue.retry();}
 catch(e){$('cloud-state').textContent=e.message;}
};
})();
