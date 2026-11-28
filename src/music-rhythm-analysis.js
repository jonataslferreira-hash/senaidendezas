// Analysis reads only accessible audio, locally; it never changes the playback
// element's CORS mode. Files without CORS or too large safely use ordinary fade.
const MAX_BYTES = 12 * 1024 * 1024;
async function readLimited(url) {
  if (url.startsWith('data:') && url.length > MAX_BYTES * 1.4) throw Error('large');
  const response = await fetch(url, {signal: AbortSignal.timeout(15000)});
  if (!response.ok || Number(response.headers.get('content-length')) > MAX_BYTES) throw Error('unavailable');
  if (!response.body) { const bytes = await response.arrayBuffer(); if(bytes.byteLength > MAX_BYTES) throw Error('large'); return bytes; }
  const reader = response.body.getReader(), chunks = []; let total = 0;
  try {
    while (true) { const {done,value} = await reader.read(); if (done) break; total += value.byteLength; if(total > MAX_BYTES) throw Error('large'); chunks.push(value); }
  } finally { await reader.cancel().catch(()=>{}); }
  const bytes = new Uint8Array(total); let pos=0; for(const chunk of chunks){bytes.set(chunk,pos);pos+=chunk.length;} return bytes.buffer;
}
async function runAnalysis(url) {
  let worker;
  try {
    const bytes = await readLimited(url);
    const Context = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    if (!Context || !globalThis.Worker) return null;
    const context = new Context(1, 1, 11025);
    const buffer = await context.decodeAudioData(bytes);
    if (buffer.duration < 8 || buffer.duration > 900) return null;
    const channel = buffer.getChannelData(0), count = Math.min(channel.length, Math.floor(buffer.sampleRate * 40));
    const start = channel.slice(0,count), end = channel.slice(channel.length-count);
    const endOffset = (channel.length-count) / buffer.sampleRate;
    return await new Promise(resolve=>{
      worker = new Worker(new URL('./music-rhythm-worker.js', import.meta.url), {type:'module'});
      const timer = setTimeout(()=>resolve(null), 10000);
      worker.onmessage = e=>{clearTimeout(timer);resolve(e.data);};
      worker.onerror = ()=>{clearTimeout(timer);resolve(null);};
      worker.postMessage({start,end,endOffset,sampleRate:buffer.sampleRate},[start.buffer,end.buffer]);
    });
  } catch { return null; } finally { worker?.terminate(); }
}

// Bound decoding work even when the user rapidly changes many tracks.
let running = 0;
const jobs = [];
function pump() {
  while (running < 2 && jobs.length) {
    const {url,resolve} = jobs.shift(); running++;
    runAnalysis(url).then(resolve,()=>resolve(null)).finally(()=>{running--;pump();});
  }
}
export function analyzeRhythm(url) {
  if (jobs.length >= 4) return Promise.resolve(null);
  return new Promise(resolve=>{jobs.push({url,resolve});pump();});
}
