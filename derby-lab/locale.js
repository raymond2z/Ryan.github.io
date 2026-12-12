(()=>{
'use strict';
const params=new URLSearchParams(location.search);
let language=params.get('lang');
if(!['zh-Hant','en'].includes(language)){
  try{language=localStorage.getItem('derby-language');}catch{}
}
let zh=language==='zh-Hant';
const pick=(english,chinese)=>zh?chinese:english;
const messages=new Map(),rules=[];
function add(text){
  for(const line of text.trim().split('\n')){
    const parts=line.trim().split('|');
    if(parts.length===2)messages.set(parts[0],parts[1]);
  }
}
function translate(text){
  if(messages.has(text))return messages.get(text);
  for(const [pattern,output] of rules)if(pattern.test(text))return text.replace(pattern,output);
  return text;
}
function word(text){return zh?translate(text):text;}
// Original authored strings stay attached to their nodes. Language changes
// preserve focus, input values, playback and immutable notebook snapshots.
const originals=new WeakMap(),dynamic=new WeakMap();
const skip='script,style,textarea,pre,[data-verbatim],#language';
function textNode(node){
  if(!node.parentElement||dynamic.has(node.parentElement))return;
  if(!originals.has(node)&&!/[a-zA-Z]{2}/.test(node.data))return;
  if(node.parentElement.closest(skip))return;
  const source=originals.get(node)??node.data;
  if(!source.trim()||!/[a-zA-Z]/.test(source))return;
  const result=zh?source.replace(source.trim(),()=>node.parentElement.dataset.zh||translate(source.trim())):source;
  if(result!==node.data){originals.set(node,source);node.data=result;}
}
function element(el){
  if(el.matches(skip)&&!dynamic.has(el))return;
  if(dynamic.has(el)){
    const val=dynamic.get(el)();
    if(el.textContent!==val)el.textContent=val;
  }
  for(const key of ['placeholder','aria-label','title']){
    if(!el.hasAttribute(key))continue;
    const base=originals.get(el)||{};
    const value=el.getAttribute(key);
    if(!base[key]||base[key].last!==value)base[key]={source:value};
    const next=word(base[key].source);
    base[key].last=next;originals.set(el,base);
    if(value!==next)el.setAttribute(key,next);
  }
}
function scan(root){
  if(root.nodeType===3)return textNode(root);
  if(root.nodeType!==1||root.closest(skip))return;
  element(root);
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
  for(let node=walker.nextNode();node;node=walker.nextNode()){
    if(node.nodeType===3)textNode(node);else element(node);
  }
}
function bind(el,fn){
  dynamic.set(el,fn);el.textContent=fn();
}
// Only listen for app-rendered replacements. Editing text data here does
// not itself generate childList events. User-entered strings are bound
// separately and never treated as translation keys.
const observer=new MutationObserver(changes=>{
  if(!zh)return;
  for(const change of changes){
    if(change.type==='attributes'){element(change.target);continue;}
    for(const node of change.addedNodes)if(node.isConnected)scan(node);
  }
});
function refresh(){
  document.documentElement.lang=pick('en','zh-Hant');
  const button=document.getElementById('language');
  if(button){
    button.lang=pick('zh-Hant','en');
    button.textContent=pick('繁中','English');
    button.setAttribute('aria-label',pick('切換至繁體中文','Switch to English'));
  }
  scan(document.body);
  for(const link of document.querySelectorAll('a[data-lab-link]')){
    const [path,anchor]=link.getAttribute('href').split('#');
    const [file,query]=path.split('?');
    const p=new URLSearchParams(query);
    p.set('lang',document.documentElement.lang);
    link.setAttribute('href',file+'?'+p.toString()+(anchor?'#'+anchor:''));
  }
  window.dispatchEvent(new Event('derby-language'));
}
function init(){
  const button=document.getElementById('language');
  if(button)button.onclick=()=>{
    zh=!zh;
    const selected=pick('en','zh-Hant');
    try{localStorage.setItem('derby-language',selected);}catch{}
    try{
      const url=new URL(location.href);url.searchParams.set('lang',selected);
      history.replaceState(null,'',url);
    }catch{}
    refresh();
  };
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-label','title','placeholder']});
  refresh();
}
window.DerbyLocale={pick,word,add,bind,init,rules,demo:params.get("demo")==="1",lesson:location.hash.startsWith('#setup=')?null:params.get('lesson')};
})();
