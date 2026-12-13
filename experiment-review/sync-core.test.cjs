const test=require('node:test'),assert=require('node:assert/strict'),{Queue,endpoint,googleOrigin}=require('./sync-core.js');
function harness(){const tasks=new Map(),sent=[],states=[];let n=0;const q=new Queue({send:x=>sent.push(x),status:(...s)=>states.push(s),schedule:fn=>{tasks.set(++n,fn);return n;},cancel:id=>tasks.delete(id),uuid:()=>`request-${++n}`});const tick=()=>{const [id,fn]=tasks.entries().next().value||[];if(fn){tasks.delete(id);fn();}};const connect=()=>q.configure({endpoint:'https://script.google.com/macros/s/example/exec',code:'class'});return {q,sent,states,tick,connect};}
test('strict collector URL and acknowledgement origins',()=>{assert.equal(endpoint('https://script.google.com/macros/s/ABC-123/exec'),'https://script.google.com/macros/s/ABC-123/exec');for(const s of ['https://evil.com/exec','https://script.google.com.evil.com/macros/s/a/exec','https://script.google.com/macros/s/a/exec?q=x'])assert.throws(()=>endpoint(s));assert(googleOrigin('https://n-abc-script.googleusercontent.com'));assert(!googleOrigin('https://evilscript.googleusercontent.com'));});
test('only a matching successful server receipt marks the saved version delivered',()=>{const h=harness();h.connect();h.q.enqueue({id:'A'});h.tick();assert.equal(h.sent.length,1);assert(!h.q.acknowledge('https://evil.com',{type:'classroom-receipt',request:h.sent[0].id,ok:true,receipt:'x'}));assert(!h.q.acknowledge('https://script.google.com',{type:'classroom-receipt',request:'wrong',ok:true,receipt:'x'}));assert(h.q.pending);h.q.acknowledge('https://script.google.com',{type:'classroom-receipt',request:h.sent[0].id,ok:true,receipt:'ok'});assert.equal(h.q.pending,null);assert.equal(h.states.at(-1)[0],'received');});
test('edits while sending are coalesced and sent after the first receipt',()=>{const h=harness();h.connect();h.q.enqueue({v:1});h.tick();h.q.enqueue({v:2});h.q.enqueue({v:3});h.q.acknowledge('https://script.google.com',{type:'classroom-receipt',request:h.sent[0].id,ok:true,receipt:'ok'});assert.equal(h.sent.length,2);assert.equal(JSON.parse(h.sent[1].raw).v,3);assert.notEqual(h.states.at(-1)[0],'received');});
test('timeouts stop after three tries and preserve pending data; explicit retry restarts',()=>{const h=harness();h.connect();h.q.enqueue({v:1});h.tick();for(let i=0;i<5;i++)h.tick();assert.equal(h.sent.length,3);assert.equal(h.states.at(-1)[0],'failed');assert(h.q.pending);h.q.retry();assert.equal(h.sent.length,4);});
test('without configuration records remain local; disconnect ignores in-flight acknowledgement',()=>{const h=harness();h.q.enqueue({v:1});assert.equal(h.sent.length,0);h.connect();assert.equal(h.sent.length,1);const id=h.sent[0].id;h.q.configure(null);assert(!h.q.acknowledge('https://script.google.com',{type:'classroom-receipt',request:id,ok:true,receipt:'x'}));assert(h.q.pending);});
test('Browser timers have the correct receiver and a new student drops both pending and active work',()=>{
 const vm=require('node:vm'),fs=require('node:fs');
 const clock=vm.createContext({});
 vm.runInContext(`
  'use strict';
  let next=0;
  const scheduled=new Map();
  function setTimeout(fn){if(this!==globalThis)throw TypeError('Illegal invocation');scheduled.set(++next,fn);return next;}
  function clearTimeout(id){if(this!==globalThis)throw TypeError('Illegal invocation');scheduled.delete(id);}
 `,clock);
 clock.URL=URL;
 vm.runInContext(fs.readFileSync(require.resolve('./sync-core.js'),'utf8'),clock);
 const states=[],sent=[];
 const q=new clock.ExperimentSync.Queue({send:x=>sent.push(x),status:s=>states.push(s),uuid:()=>'a'});
 const size=()=>vm.runInContext('scheduled.size',clock);
 q.configure({endpoint:'https://script.google.com/macros/s/example/exec',code:'test'});
 q.enqueue({v:1});assert.equal(size(),1);
 q.retry();assert.equal(size(),1);assert.ok(q.active);
 q.retry();assert.equal(size(),1,'retry during an active send must keep its timeout');
 q.enqueue({v:2});q.clearSession();
 assert.equal(size(),0);assert.equal(q.pending,null);assert.equal(q.active,null);assert.equal(q.config,null);
 assert.equal(states.at(-1),'local');
 assert.equal(q.acknowledge('https://script.google.com',{type:'classroom-receipt',request:'a',ok:true,receipt:'ok'}),false);
 q.enqueue({v:3});q.retry();assert.equal(sent.length,1);assert.equal(size(),0);
});
test('An online event during a send leaves its timeout and retry path intact',()=>{
 const h=harness();h.connect();h.q.enqueue({v:1});h.tick();h.q.retry();h.tick();
 assert.equal(h.states.at(-1)[0],'retrying');h.tick();assert.equal(h.sent.length,2);
});
