// Node bridge for the production browser worker, including the JS fallback.
import {parentPort,workerData} from 'node:worker_threads';
import {readFileSync} from 'node:fs';
globalThis.self=globalThis;
globalThis.postMessage=(data,transfer=[])=>parentPort.postMessage(data,transfer);
globalThis.fetch=async url=>{
  if(workerData?.fallback)throw Error('offline');
  const bytes=readFileSync(url);
  return {ok:true,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};
};
await import('./derby-worker.mjs');
parentPort.on('message',data=>self.onmessage({data}));
