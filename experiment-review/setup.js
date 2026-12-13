(()=>{
'use strict';
const $=id=>document.getElementById(id),p=DerbyLocale.pick;
let status='';
function render(){
 document.title=p('Teacher setup · Derby Lab','教師設定 · 小車實驗室');
 const messages={
  code:p('Enter your class submission code.','請輸入班級提交代碼。'),
  endpoint:p('Enter a Google Apps Script deployment URL ending in /exec.','請輸入以 /exec 結尾的 Google Apps Script 部署網址。'),
  ready:p('Keep this link within your class. Students must connect before sending.','只限班內使用。學生須先連接才會開始傳送。')
 };
 $('setup-status').textContent=messages[status]||'';
 if(status==='ready'){
  // The collector acknowledges only the configured published origin.
  const link=new URL('https://raymond2z.github.io/Ryan.github.io/derby-lab/');
  link.searchParams.set('lang',document.documentElement.lang);
  link.hash=new URLSearchParams({collector:ExperimentSync.endpoint($('endpoint').value.trim()),code:$('code').value}).toString();
  $('student-link').value=link.href;
 }else $('student-link').value='';
}
$('make-link').onclick=()=>{
 try{
  ExperimentSync.endpoint($('endpoint').value.trim());
  status=$('code').value.trim()?'ready':'code';
 }catch{status='endpoint';}
 render();
};
$('endpoint').oninput=$('code').oninput=()=>{status='';render();};
window.addEventListener('derby-language',render);
DerbyLocale.init();
})();
