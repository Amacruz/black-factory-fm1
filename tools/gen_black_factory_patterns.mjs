// SPDX-License-Identifier: GPL-3.0-only
// One source of truth for original patterns, MIDI imports and native demo rendering.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const source=JSON.parse(readFileSync('black-factory/patterns/patterns.json','utf8'));
const {patterns}=source;
assert.equal(source.version,1);assert.equal(source.stepsPerBar,16);assert.equal(patterns.length,4);
const kits=['body-87','dirty-break'].map(n=>JSON.parse(readFileSync('black-factory/kits/'+n+'.sloopdrums.json','utf8')));
const out='build/black-factory-patterns';mkdirSync(out,{recursive:true});mkdirSync('build/gen',{recursive:true});
const allowed=[36,35,38,39,42,46,44,37,40,43,48,49,51,70,63,56];
const u32=v=>[(v>>>24)&255,(v>>>16)&255,(v>>>8)&255,v&255];
const vlq=n=>{const b=[n&127];while(n>>=7)b.unshift((n&127)|128);return b;};
function midi(p,steps,channel,gate){
 const events=[];const tempo=Math.round(60000000/p.bpm);
 events.push([0,0,[255,81,3,(tempo>>16)&255,(tempo>>8)&255,tempo&255]]);
 steps.forEach((v,i)=>{
  const notes=Array.isArray(v)?v:v?[v]:[];
  const at=i*120; const length=channel===9?30:Math.max(1,Math.round(120*gate/127));
  for(const n of notes){
   events.push([at,1,[144|channel,n,i%4===0?115:92]],[at+length,0,[128|channel,n,0]]);
  }
 });
 events.push([1920,2,[255,47,0]]);
 events.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 let last=0;const bytes=[];
 for(const [tick,,data] of events){bytes.push(...vlq(tick-last),...data);last=tick;}
 return Buffer.from([77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,...u32(bytes.length),...bytes]);
}
const row=a=>'{'+a.join(',')+'}';
const noteRow=v=>{const a=Array.isArray(v)?v:v?[v]:[];assert(a.length<=4&&new Set(a).size===a.length&&a.every(n=>Number.isInteger(n)&&n>=1&&n<=127));return row([...a,...Array(4-a.length).fill(0)]);};
const lines=['/* generated; do not edit */','#pragma once','typedef struct { uint8_t engine,preset,level,gate; uint8_t notes[16][4]; } bf_track_t;','typedef struct { const char *name; uint8_t bpm,swing,kit; bf_track_t track[3]; uint16_t drum[16]; } bf_pattern_t;'];
for(const p of patterns){
 assert(p.bpm>=60&&p.bpm<=180&&p.swing>=0&&p.swing<=100&&p.tracks.length===3&&p.drums.length===16);
 assert(/^[a-z0-9-]+$/.test(p.slug));assert(/^[A-Z ]+$/.test(p.name));
 const kit=['body-87','dirty-break'].indexOf(p.kit);assert(kit>=0);
 p.tracks.forEach((t,i)=>{
  assert([0,1].includes(t.engine)&&t.preset>=22&&t.preset<30&&t.level>=0&&t.level<=127&&t.gate>=1&&t.gate<=127&&t.steps.length===16);
  t.steps.forEach(noteRow);
  writeFileSync(out+'/'+p.slug+'-t'+(i+1)+'.mid',midi(p,t.steps,i,t.gate));
 });
 p.drums.forEach(notes=>assert(Array.isArray(notes)&&new Set(notes).size===notes.length&&notes.every(n=>allowed.includes(n))));
 writeFileSync(out+'/'+p.slug+'-drums.mid',midi(p,p.drums,9,32));
}
lines.push('static const bf_pattern_t BF_PATTERNS[] = {');
for(const p of patterns){
 lines.push('{"'+p.name+'",'+p.bpm+','+p.swing+','+['body-87','dirty-break'].indexOf(p.kit)+',{');
 for(const t of p.tracks)lines.push('{'+[t.engine,t.preset,t.level,t.gate].join(',')+',{'+t.steps.map(noteRow).join(',')+'}},');
 lines.push('},{'+p.drums.map(notes=>notes.reduce((m,n)=>m|(1<<allowed.indexOf(n)),0)).join(',')+'}},');
}
lines.push('};','static const uint8_t BF_KITS[2][364] = {');
for(const k of kits){
 const bytes=new Uint8Array(364);bytes.set(Buffer.from(k.name,'ascii').subarray(0,8));bytes[8]=k.crush;
 k.sounds.forEach((s,i)=>bytes.set(s,12+i*22));lines.push(row([...bytes])+',');
}
lines.push('};');
writeFileSync('build/gen/black_factory_patterns.h',lines.join('\n')+'\n');
writeFileSync(out+'/patterns.json',JSON.stringify(source,null,2)+'\n');
console.log('Validated and generated 4 patterns / 16 individual MIDI files');
