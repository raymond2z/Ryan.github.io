(()=>{
'use strict';
const {pick}=DerbyLocale;
DerbyLocale.add(`
On flat ground, car A has 14 mm of clearance and car B has 18 mm.|在平地上，A 車離地 14 毫米，B 車離地 18 毫米。
Ground clearance on a flat surface|平地上的離地高度
40 mm wheels   /   100 mm wheelbase   /   140 mm body|輪徑 40 mm　／　軸距 100 mm　／　車長 140 mm
Which car will touch the guide?|哪輛車會碰到導軌？
`);
const buttons=[...document.querySelectorAll('#choices button')],note=document.getElementById('guess-note');
let choice=-1;
function render(){
 document.title=pick('Derby Lab · Design a faster, smoother ride','Derby Lab · 小車實驗室');
 if(choice<0)return;
 note.hidden=false;
 buttons.forEach((button,i)=>button.setAttribute('aria-pressed',i===choice));
 note.textContent=pick('Your pick is “'+buttons[choice].textContent+'”. Watch both cars and pause at the bend to check.','你的預測是「'+buttons[choice].textContent+'」。觀看雙車示範，在彎道暫停核對。');
}
buttons.forEach((button,i)=>button.onclick=()=>{choice=i;render();});
window.addEventListener('derby-language',render);
DerbyLocale.init();
})();
