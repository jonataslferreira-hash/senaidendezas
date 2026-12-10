import test from 'node:test';
import assert from 'node:assert/strict';
import {estimatePulse,rhythmPlan,rhythmDelay} from '../src/music-rhythm.js';
function clicks(bpm, seconds=30, phase=.12){const rate=8000,pcm=new Float32Array(seconds*rate);for(let t=phase;t<seconds;t+=60/bpm){const at=Math.round(t*rate);for(let i=0;i<200&&at+i<pcm.length;i++)pcm[at+i]=Math.sin(i*.3)*Math.exp(-i/65);}return pcm;}
test('estima pulsações sintéticas e rejeita silêncio',()=>{
 const bpm120=estimatePulse(clicks(120),8000),bpm126=estimatePulse(clicks(126),8000);
 assert.ok(bpm120&&Math.abs(bpm120.bpm-120)<1);assert.ok(bpm126&&Math.abs(bpm126.bpm-126)<2);assert.equal(estimatePulse(new Float32Array(8000*20),8000),null);
 const end=estimatePulse(clicks(120),8000,150);assert.ok(end.phase>=150&&end.phase<151);
});
test('planeja aproximação moderada e rejeita ritmos distantes ou introdução longa',()=>{
 const out={bpm:120,period:.5,phase:90.1},input={bpm:124,phase:.1};const plan=rhythmPlan(out,input);
 assert.ok(plan);assert.ok(plan.rateFactor>.96&&plan.rateFactor<.98);const d=rhythmDelay(plan,98,.85);assert.ok(d>=0&&d<=1);
 assert.equal(rhythmPlan(out,{bpm:90,phase:.1}),null);assert.equal(rhythmPlan(out,{bpm:120,phase:.8}),null);assert.equal(rhythmPlan(null,input),null);
});
