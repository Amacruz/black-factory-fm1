// SPDX-License-Identifier: GPL-3.0-only
// Render the actual C factory patches and the actual WASM user drum synth.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { FirmwareAudio } from '../web/preview-worklet.js';

const dir='build/black-factory-audio';
mkdirSync(dir,{recursive:true});
const names=[
 ['body-hammer','steel-pulse','acid-ritual','cult-disco','cold-strings','factory-horn','night-siren','dead-signal'],
 ['chrome-bass','broken-dx','steel-hit','noir-keys','rusted-bell','machine-stab','ghost-radio','cold-circuit']
];
const report=[];
function stats(samples,label) {
 let peak=0,sum=0,clipped=0;
 for(const v of samples) {
  assert(Number.isFinite(v)&&Math.abs(v)<=1,label+' invalid audio');
  peak=Math.max(peak,Math.abs(v));sum+=v*v;
  if(Math.abs(v)>=32767/32768)clipped++;
 }
 const rms=Math.sqrt(sum/samples.length);
 assert(peak>0.002 && rms>0.0001,label+' inaudible');
 report.push({label,peak,rms,clipped,samples:samples.length});
}
// Use upstream hostsim's PRESET=1 path: it loads all actual C patch fields.
for(let e=0;e<2;e++) for(let i=0;i<8;i++){
 const label=names[e][i],path=dir+'/'+label+'.wav';
 execFileSync('build/host/black_factory_hostsim',[String(e),String(22+i),'0',path],{env:{...process.env,PRESET:'1'}});
 const b=readFileSync(path);
 assert.equal(b.toString('ascii',0,4),'RIFF');
 const size=b.readUInt32LE(40);
 assert(size>0 && b.length>=44+size);
 const pcm=Array.from({length:size/2},(_,j)=>b.readInt16LE(44+j*2)/32768);
 stats(pcm,label);
}
const module=await WebAssembly.compile(readFileSync('build/preview/sloop-preview.wasm'));
// Firmware pad order differs from the drum synth file's DS_LANE_NOTE order.
const pads=[36,35,38,39,42,46,44,37,40,43,48,49,51,70,63,56];
const notes=[36,38,39,42,46,43,48,49,51,70,63,37,56,75,35,40];
const labels=['kick','snare','clap','closed-hat','open-hat','low-tom','high-tom','crash','ride','shaker','conga','rim','cowbell','clave','kick-2','snare-2'];
function wav(path,l,r,rate){
 const b=Buffer.alloc(44+l.length*4);
 b.write('RIFF',0); b.writeUInt32LE(b.length-8,4); b.write('WAVEfmt ',8);
 b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);
 b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);
 b.write('data',36);b.writeUInt32LE(l.length*4,40);
 for(let i=0;i<l.length;i++){
  b.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(l[i]*32768))),44+4*i);
  b.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(r[i]*32768))),46+4*i);
 }
 writeFileSync(path,b);
}
for(const name of ['body-87','dirty-break']){
 const kit=JSON.parse(readFileSync('black-factory/kits/'+name+'.sloopdrums.json','utf8'));
 const raw=new Uint8Array(364);
 raw.set(Buffer.from(kit.name,'ascii').subarray(0,8));raw[8]=kit.crush;
 kit.sounds.forEach((v,i)=>raw.set(v,12+i*22));
 for(let lane=0;lane<16;lane++){
  const dsp=new FirmwareAudio(module);
  dsp.write(raw);dsp.w.preview_kit(0);
  // Clave (75) has no dedicated lane in LANE_NOTE: use the MIDI note path instead.
  // Other lanes may share a MIDI mapping, so verify the exact dsnd_t lane using a
  // temporary copy on the kick pad; each audition still uses its original parameters.
  const isolated=raw.slice();
  isolated.set(kit.sounds[lane],12);
  dsp.write(isolated);dsp.w.preview_kit(0);
  dsp.w.preview_hit(0,0,110);
  const rate=dsp.w.preview_rate(),l=new Float32Array(rate*2),r=new Float32Array(rate*2);
  dsp.render(l,r);
  const label=name+'-'+labels[lane];
  stats(l,label);
  wav(dir+'/'+label+'.wav',l,r,rate);
 }
}
writeFileSync(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
console.log('Rendered and measured '+report.length+' original sounds');
for(const r of report)console.log(r.label+' peak='+r.peak.toFixed(4)+' rms='+r.rms.toFixed(4)+' clipped='+r.clipped);
