import {createProject} from './project-fixture.js';
import {test,expect} from '@playwright/test';
import {editorTracks} from '../../src/editor-playlist.js';
test('player do editor tem faixas, volume inicial de 35%, slowed, capa e CD; arquivo pessoal persiste',async({page})=>{
  // A short local WAV keeps this test independent from music hosting and silent.
  const wav=Buffer.alloc(44+160000);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(160000,40);
  await page.route('https://**.vgmtreasurechest.com/**',route=>route.fulfill({contentType:'audio/wav',body:wav}));
  await page.addInitScript(()=>{if(!localStorage.getItem('sl-music-shuffle'))localStorage.setItem('sl-music-shuffle','false');});
  await page.goto('/');
  await expect(page.locator('.create-import-card [data-studio-action=new]')).toBeVisible();
  await expect(page.locator('.create-import-card [data-studio-action=upload-slides]')).toBeVisible();
  await expect(page.locator('.experience-tags')).toHaveCount(0);
  await createProject(page);
  await expect(page.locator('[data-editor-music]')).toBeVisible();
  await expect(page.locator('audio[data-editor-soundtrack]')).toHaveJSProperty('volume',.35);
  await expect(page.locator('audio[data-editor-soundtrack]')).toHaveJSProperty('playbackRate',.85);
  await page.getByRole('button',{name:'Abrir músicas do editor'}).click();
  await expect(page.locator('.mp3-tracks .mp3-track')).toHaveCount(editorTracks.length);
  await expect(page.getByRole('button',{name:'Reprodução aleatória',exact:true})).toHaveAttribute('aria-pressed','false');
  const seen=new Set([await page.locator('.music-info strong').textContent()]);for(let i=0;i<editorTracks.length-1;i++){await page.getByRole('button',{name:'Próxima música',exact:true}).first().click();seen.add(await page.locator('.music-info strong').textContent());}expect(seen.size).toBe(editorTracks.length);
  await page.locator('[data-music-upload]').setInputFiles({name:'Meu som.wav',mimeType:'audio/wav',buffer:wav});
  await expect(page.locator('.music-info strong')).toHaveText('Meu som');
  await page.reload();await expect(page.locator('.music-info strong')).toBeVisible();
  await page.getByRole('button',{name:'Abrir músicas do editor'}).click();
  await expect(page.locator('.mp3-tracks .mp3-track')).toHaveCount(editorTracks.length+1);
  await page.locator('.mp3-tracks').getByRole('button',{name:/Meu som Sua biblioteca/}).click();await expect(page.locator('.music-info strong')).toHaveText('Meu som');
  await page.screenshot({path:'test-results/editor-music.png',fullPage:true,animations:'disabled'});
});

test('autoplay bloqueado mantém a intenção e tenta novamente na primeira interação',async({page})=>{
 await page.goto('/');
 const first=await page.evaluate(async()=>{
  const {EditorMusic}=await import('/src/editor-music.js'),root=document.createElement('div'),button=document.createElement('button');
  button.id='music-autoplay-retry';button.textContent='Interagir';document.body.append(root,button);
  const music=new EditorMusic({root,callbacks:{render(){},toast(){}}});music.paint=()=>{};music.editing=true;music.wantsPlay=true;music.loadedSelection=music.selection;
  let calls=0;music.audio.play=()=>++calls===1?Promise.reject(new DOMException('Reprodução bloqueada','NotAllowedError')):Promise.resolve();
  await music.playFile();window.__musicAutoplayRetry={music,root,button,get calls(){return calls;}};
  return {calls,wantsPlay:music.wantsPlay,blocked:music.blockedAutoplay};
 });
 expect(first).toEqual({calls:1,wantsPlay:true,blocked:true});
 await page.locator('#music-autoplay-retry').click();
 await expect.poll(()=>page.evaluate(()=>window.__musicAutoplayRetry.calls)).toBe(2);
 const retry=await page.evaluate(()=>{const {music,root,button}=window.__musicAutoplayRetry,result={wantsPlay:music.wantsPlay,blocked:music.blockedAutoplay};music.audio.remove();music.standby.remove();root.remove();button.remove();delete window.__musicAutoplayRetry;return result;});
 expect(retry).toEqual({wantsPlay:true,blocked:false});
});

test('Spotify atrasado não toca após trocar de faixa ou sair do editor',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('sl-editor-music',JSON.stringify([{id:'spotify-a',kind:'spotify',title:'Spotify A',artist:'Artista',url:'https://open.spotify.com/track/05TXKw2pxqf8ETIUdvEy6C'},{id:'spotify-b',kind:'spotify',title:'Spotify B',artist:'Artista',url:'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC'}])));
 await page.route('https://**.vgmtreasurechest.com/**',route=>route.fulfill({status:204}));
 await page.route('https://open.spotify.com/embed/iframe-api/v1',route=>route.fulfill({contentType:'application/javascript',body:`window.spotifyJobs=[];window.releaseSpotify=()=>window.onSpotifyIframeApiReady({createController(host,options,callback){const job={uri:options.uri,plays:0,pauses:0,destroyed:false,listeners:{}};job.finish=()=>{callback({addListener(name,fn){job.listeners[name]=fn;},play(){job.plays++;job.listeners.playback_update?.({data:{isPaused:false,position:0,duration:10000}});},pause(){job.pauses++;},destroy(){job.destroyed=true;}});job.listeners.playback_update?.({data:{isPaused:true,position:0,duration:10000}});job.listeners.ready?.();};window.spotifyJobs.push(job);}});`}));
 await page.goto('/');await createProject(page);await page.getByRole('button',{name:'Abrir músicas do editor'}).click();
 await page.locator(`[data-music-action=select][data-track="${editorTracks.length}"]`).click();await page.getByRole('button',{name:'Tocar música',exact:true}).first().click();
 await expect.poll(()=>page.evaluate(()=>typeof window.releaseSpotify)).toBe('function');
 await page.locator('[data-music-action=select][data-track="0"]').click();await page.evaluate(()=>window.releaseSpotify());
 await expect(page.locator('.music-info strong')).toHaveText(editorTracks[0].title);expect(await page.evaluate(()=>window.spotifyJobs.length)).toBe(0);await expect(page.locator('.spotify-editor-player')).toHaveCount(0);
 // Controller creation itself can also finish after a newer track was chosen.
 await page.locator(`[data-music-action=select][data-track="${editorTracks.length}"]`).click();await expect.poll(()=>page.evaluate(()=>window.spotifyJobs.length)).toBe(1);
 await page.locator(`[data-music-action=select][data-track="${editorTracks.length+1}"]`).click();await expect.poll(()=>page.evaluate(()=>window.spotifyJobs.length)).toBe(2);
 await page.evaluate(()=>window.spotifyJobs[1].finish());await expect(page.getByRole('button',{name:'Pausar música',exact:true}).first()).toBeVisible();
 await page.evaluate(()=>window.spotifyJobs[0].finish());expect(await page.evaluate(()=>window.spotifyJobs[0].plays)).toBe(0);expect(await page.evaluate(()=>window.spotifyJobs[0].destroyed)).toBe(true);expect(await page.evaluate(()=>window.spotifyJobs[1].plays)).toBe(1);await expect(page.locator('.music-info strong')).toHaveText('Spotify B');
 await page.locator(`[data-music-action=select][data-track="${editorTracks.length}"]`).click();await expect.poll(()=>page.evaluate(()=>window.spotifyJobs.length)).toBe(3);
 await page.getByRole('button',{name:'Voltar',exact:true}).click();await page.evaluate(()=>window.spotifyJobs[2].finish());expect(await page.evaluate(()=>window.spotifyJobs[2].plays)).toBe(0);expect(await page.evaluate(()=>window.spotifyJobs[2].destroyed)).toBe(true);await expect(page.locator('.spotify-editor-player')).toHaveCount(0);
});

test('pré-carrega próxima faixa e faz transição suave com duas fontes de áudio',async({page})=>{
 const wav=Buffer.alloc(44+320000);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(320000,40);
 await page.route('https://**.vgmtreasurechest.com/**',route=>route.fulfill({contentType:'audio/wav',body:wav}));
 await page.addInitScript(()=>{localStorage.setItem('sl-tour','done');localStorage.setItem('sl-music-shuffle','false');localStorage.setItem('sl-music-automix','true');});
 await page.goto('/');await createProject(page);await page.getByRole('button',{name:'Abrir músicas do editor'}).click();await expect(page.getByRole('button',{name:'Transição suave'})).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('audio[data-editor-soundtrack]')).toHaveJSProperty('paused',false);await page.locator('audio[data-editor-soundtrack]').evaluate(e=>{e.currentTime=4;e.dispatchEvent(new Event('timeupdate'));});
 await expect.poll(()=>page.locator('audio[data-editor-preload]').evaluate(e=>e.readyState)).toBeGreaterThanOrEqual(2);
 await page.locator('audio[data-editor-soundtrack]').evaluate(e=>{Object.defineProperty(e,'currentTime',{configurable:true,value:17.4});Object.defineProperty(e,'duration',{configurable:true,value:20});e.dispatchEvent(new Event('timeupdate'));});
 await expect(page.locator('.music-info strong')).toHaveText(editorTracks[1].title);await expect(page.locator('[data-music-volume-value]')).toHaveText('35%');await expect.poll(()=>page.evaluate(()=>[...document.querySelectorAll('audio[data-editor-soundtrack],audio[data-editor-preload]')].filter(a=>!a.paused).length)).toBe(2);
 await page.locator('[data-music-volume]').fill('0');await expect(page.locator('[data-music-volume-value]')).toHaveText('0%');await expect.poll(()=>page.evaluate(()=>[...document.querySelectorAll('audio[data-editor-soundtrack],audio[data-editor-preload]')].every(a=>a.volume===0))).toBe(true);
  await expect.poll(()=>page.locator('audio[data-editor-preload]').evaluate(e=>e.paused),{timeout:7000}).toBe(true);
 await page.getByRole('button',{name:'Transição suave'}).click();await expect(page.getByRole('button',{name:'Transição suave'})).toHaveAttribute('aria-pressed','false');
});

test('analisa batidas locais no navegador e recusa silêncio',async({page})=>{
 await page.goto('/');
 const result=await page.evaluate(async()=>{
   const {analyzeRhythm}=await import('/src/music-rhythm-analysis.js');
   const sampleRate=8000,seconds=24,length=sampleRate*seconds;
   function audio(silent){const b=new ArrayBuffer(44+length*2),v=new DataView(b);const str=(offset,value)=>[...value].forEach((c,i)=>v.setUint8(offset+i,c.charCodeAt(0)));str(0,'RIFF');v.setUint32(4,b.byteLength-8,true);str(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sampleRate,true);v.setUint32(28,sampleRate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,length*2,true);if(!silent)for(let t=.1;t<seconds;t+=.5)for(let i=0;i<200;i++)v.setInt16(44+(Math.floor(t*sampleRate)+i)*2,Math.sin(i*.3)*Math.exp(-i/65)*28000,true);return URL.createObjectURL(new Blob([b],{type:'audio/wav'}));}
   const sound=audio(false),silence=audio(true);try{return {beat:await analyzeRhythm(sound),silent:await analyzeRhythm(silence)};}finally{URL.revokeObjectURL(sound);URL.revokeObjectURL(silence);}
 });
 expect(result.beat).not.toBeNull();expect(result.beat.start.bpm).toBeGreaterThan(117);expect(result.beat.start.bpm).toBeLessThan(123);expect(result.beat.end.bpm).toBeGreaterThan(117);expect(result.silent).toEqual({start:null,end:null});
});

function pulse(bpm){const sr=8000,seconds=25,n=sr*seconds,wav=Buffer.alloc(44+n*2);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(sr,24);wav.writeUInt32LE(sr*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(n*2,40);for(let t=.1;t<seconds;t+=60/bpm)for(let i=0;i<200;i++)wav.writeInt16LE(Math.round(Math.sin(i*.3)*Math.exp(-i/65)*28000),44+(Math.floor(t*sr)+i)*2);return wav;}

test('automix usa BPM compatível e preserva a velocidade ao desligar',async({page})=>{

 const a=pulse(120),b=pulse(124);await page.route('https://**.vgmtreasurechest.com/**',route=>route.fulfill({contentType:'audio/wav',headers:{'access-control-allow-origin':'*'},body:route.request().url()===editorTracks[0].url?a:b}));
 await page.addInitScript(()=>{localStorage.setItem('sl-tour','done');localStorage.setItem('sl-music-shuffle','false');localStorage.setItem('sl-music-automix','true');window.rhythmResults=[];const Original=window.Worker;window.Worker=class extends Original{constructor(...args){super(...args);this.addEventListener('message',e=>window.rhythmResults.push(e.data));}};});
 await page.goto('/');await createProject(page);await page.getByRole('button',{name:'Abrir músicas do editor'}).click();
 await page.locator('audio[data-editor-soundtrack]').evaluate(e=>{e.currentTime=5;e.dispatchEvent(new Event('timeupdate'));});
 await expect.poll(()=>page.evaluate(()=>window.rhythmResults?.filter(r=>r.start&&r.end).length||0),{timeout:20000}).toBeGreaterThanOrEqual(2);
 await expect.poll(()=>page.locator('audio[data-editor-preload]').evaluate(e=>e.readyState)).toBeGreaterThanOrEqual(2);
 await page.locator('audio[data-editor-soundtrack]').evaluate(e=>{Object.defineProperty(e,'currentTime',{configurable:true,value:21.8});e.dispatchEvent(new Event('timeupdate'));});
 await expect(page.locator('.music-info strong')).toHaveText(editorTracks[1].title);const playbackRate=await page.locator('audio[data-editor-soundtrack]').evaluate(e=>e.playbackRate);expect(playbackRate).toBeLessThan(.85);
 await page.getByRole('button',{name:'Transição suave'}).click();await expect(page.locator('audio[data-editor-soundtrack]')).toHaveJSProperty('playbackRate',.85);await expect(page.locator('audio[data-editor-preload]')).toHaveJSProperty('paused',true);
});


test('automix analisa arquivos enviados pelo usuário',async({page})=>{
 await page.route('https://**.vgmtreasurechest.com/**',route=>route.fulfill({status:204}));
 await page.addInitScript(()=>{localStorage.setItem('sl-tour','done');localStorage.setItem('sl-music-shuffle','false');localStorage.setItem('sl-music-automix','true');window.rhythmResults=[];const Original=window.Worker;window.Worker=class extends Original{constructor(...args){super(...args);this.addEventListener('message',e=>window.rhythmResults.push(e.data));}};});
 await page.goto('/');await createProject(page);await page.getByRole('button',{name:'Abrir músicas do editor'}).click();
 await page.locator('[data-music-upload]').setInputFiles({name:'Arquivo A.wav',mimeType:'audio/wav',buffer:pulse(120)});await expect(page.locator('.music-info strong')).toHaveText('Arquivo A');
 await page.locator('[data-music-upload]').setInputFiles({name:'Arquivo B.wav',mimeType:'audio/wav',buffer:pulse(124)});await expect(page.locator('.music-info strong')).toHaveText('Arquivo B');
 await page.locator(`[data-music-action=select][data-track="${editorTracks.length}"]`).click();
 await expect(page.locator('.music-info strong')).toHaveText('Arquivo A');
 await page.locator('audio[data-editor-soundtrack]').evaluate(e=>e.dispatchEvent(new Event('timeupdate')));
 await expect.poll(()=>page.evaluate(()=>window.rhythmResults?.filter(r=>r.start&&r.end).length||0),{timeout:20000}).toBeGreaterThanOrEqual(2);
 await expect.poll(()=>page.locator('audio[data-editor-preload]').evaluate(e=>e.readyState)).toBeGreaterThanOrEqual(2);
 await page.locator('audio[data-editor-soundtrack]').evaluate(e=>{Object.defineProperty(e,'currentTime',{configurable:true,value:21.8});e.dispatchEvent(new Event('timeupdate'));});
 await expect(page.locator('.music-info strong')).toHaveText('Arquivo B');
});
