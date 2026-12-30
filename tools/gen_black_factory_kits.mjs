// SPDX-License-Identifier: GPL-3.0-only
// Original BLACK FACTORY drum voices; uses SLOOP 2.8.5 dsnd_t layout.
import {writeFileSync, mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
function makeKits() {
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,Math.round(v)));
  const dec=ms=>clamp(127*Math.log(Math.max(5,ms)/5)/Math.log(800),0,127);
  const cut=hz=>clamp(127*Math.log(Math.max(30,hz)/30)/Math.log(16000/30),0,127);
  const midi=hz=>clamp((69+12*Math.log2(hz/440))*16,0,2047);
  function sound({wave=0,hz=100,bend=0,bt=20,hold=0,decay=100,tlev=0,t2=0,t2lev=0,click=0,src=0,nlev=0,nhold=0,ndec=50,mode=0,all=false,res=0,fc=16000,fe=0,hpf=0,chip=0,drive=0,db=-6}){
    const p=midi(hz);
    return [wave,src,p>>4,p&15,bend,dec(bt),clamp(hold/2,0,255),dec(decay),tlev,clamp(t2*32,0,255),t2lev,click,nlev,clamp(nhold/2,0,255),dec(ndec),mode|(all?4:0)|(clamp(res*31,0,31)<<3),cut(fc),clamp(fe*127/Math.log2(16000/30),-128,127)&255,hpf?cut(hpf):0,chip?midi(chip)>>4:0,drive,clamp(128+4*db,0,255)];
  }
  const body=[
    {wave:1,hz:55,bend:32,bt:34,decay:220,tlev:116,click:58,drive:88,db:-5},
    {wave:2,hz:185,bend:8,bt:15,decay:100,tlev:82,t2:1.7,t2lev:64,src:1,nlev:116,nhold:20,ndec:145,mode:3,fc:1200,drive:72},
    {src:17,nlev:120,ndec:180,mode:2,fc:1500,res:.4,hpf:700,drive:45},
    {hz:235,src:2,nlev:105,ndec:33,mode:3,fc:7200,hpf:5500,drive:30},
    {hz:235,src:2,nlev:104,ndec:275,mode:3,fc:6800,hpf:5000,drive:25},
    {wave:4,hz:90,bend:22,bt:100,decay:260,tlev:108,drive:80,click:30},
    {wave:4,hz:145,bend:18,bt:80,decay:215,tlev:108,drive:75,click:25},
    {hz:170,src:3,nlev:100,ndec:900,mode:3,fc:3500,drive:40},
    {wave:4,hz:1100,decay:400,tlev:76,src:2,nlev:76,ndec:550,mode:2,fc:5500,res:.45},
    {src:1,nlev:92,ndec:60,mode:2,fc:6300,res:.3},
    {wave:4,hz:310,bend:9,bt:20,decay:150,tlev:102,drive:54},
    {wave:2,hz:1600,decay:28,tlev:94,t2:1.5,t2lev:60,click:65,drive:55},
    {wave:5,hz:510,decay:175,tlev:104,mode:2,all:true,fc:2400,res:.48,drive:40},
    {wave:4,hz:2200,decay:44,tlev:88,click:25,drive:42},
    {wave:1,hz:46,bend:23,bt:42,decay:360,tlev:120,click:45,drive:95,db:-7},
    {wave:4,hz:290,bend:12,bt:20,decay:85,tlev:80,src:4,chip:4200,nlev:105,ndec:110,drive:68}
  ];
  const dirty=[
    {wave:1,hz:58,bend:19,bt:35,decay:265,tlev:118,click:35,src:1,nlev:35,ndec:12,mode:1,fc:3000,drive:64},
    {wave:2,hz:172,bend:5,bt:18,decay:135,tlev:94,t2:1.6,t2lev:63,src:1,nlev:112,nhold:10,ndec:190,mode:2,fc:2750,res:.25,drive:50},
    {src:17,nlev:112,ndec:155,mode:2,fc:1150,res:.3,drive:35},
    {hz:260,src:2,nlev:95,ndec:42,mode:2,fc:5800,res:.3,hpf:3900},
    {hz:260,src:3,nlev:91,ndec:250,mode:2,fc:5400,res:.25,hpf:3600},
    {wave:2,hz:110,bend:8,bt:35,decay:250,tlev:110,click:16,drive:35},
    {wave:2,hz:175,bend:8,bt:35,decay:190,tlev:104,click:16,drive:35},
    {src:3,nlev:90,ndec:950,mode:2,fc:3700,res:.3,drive:25},
    {hz:320,src:2,nlev:93,ndec:540,mode:2,fc:4100,res:.45,click:15},
    {src:4,chip:7400,nlev:83,ndec:68,mode:2,fc:4600,res:.24},
    {wave:1,hz:290,bend:4,bt:25,decay:160,tlev:100,click:22,drive:30},
    {wave:2,hz:1300,decay:32,tlev:92,click:48,src:1,nlev:25,ndec:15,drive:40},
    {wave:5,hz:590,decay:200,tlev:90,mode:2,all:true,fc:2100,res:.4,drive:22},
    {wave:4,hz:1900,decay:48,tlev:82,src:4,chip:5500,nlev:32,ndec:30},
    {wave:1,hz:48,bend:18,bt:40,decay:380,tlev:116,click:25,drive:70,db:-8},
    {wave:2,hz:235,bend:5,bt:12,decay:78,tlev:78,src:1,nlev:104,ndec:105,mode:2,fc:3900,res:.35,drive:45}
  ];
  return [["BODY 87",0x03,body],["DIRTY BR",0x24,dirty]].map(([name,crush,rows])=>({format:"sloop-drumsynth",version:1,name,crush,sounds:rows.map(sound)}));
}
function validate(k){
  if(k.format!=="sloop-drumsynth"||k.version!==1||k.name.length>8||k.crush<0||k.crush>127||k.sounds.length!==16)throw Error("kit header");
  for(const s of k.sounds){
    if(s.length!==22||s.some(v=>!Number.isInteger(v)||v<0||v>255)||s[0]>5||(s[1]&15)>4||(s[1]&~31)||s[3]>15||s[4]>96||[2,5,7,8,10,11,12,14,16,18,19,20].some(i=>s[i]>127)||!(s[8]||s[12]||s[11]))throw Error("invalid voice "+JSON.stringify(s));
  }
  if(new Set(k.sounds.map(s=>s.join(","))).size!==16)throw Error("duplicate lane");
}
const kits=makeKits(); kits.forEach(validate);
const dir=fileURLToPath(new URL('../black-factory/kits/',import.meta.url)); mkdirSync(dir,{recursive:true});
for(const [i,k] of kits.entries()) writeFileSync(dir+['body-87','dirty-break'][i]+'.sloopdrums.json',JSON.stringify(k,null,2)+'\n');
console.log('Validated 2 kits / 32 distinct voices');
