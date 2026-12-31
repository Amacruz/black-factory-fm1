#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-only
"""Generate original industrial transmission samples, without borrowed recordings."""
import math
import random
import subprocess
import tempfile
import wave
import json
import struct
from pathlib import Path

RATE=22050
OUT=Path("build/black-factory-transmission")
OUT.mkdir(parents=True,exist_ok=True)
rng=random.Random(1987)
manifest=[]
def save(name,x,category,text=None):
    fade=min(110,len(x)//2)
    for i in range(fade):
        x[i]*=i/fade
        x[-1-i]*=i/fade
    peak=max(abs(v) for v in x)
    assert peak>0.0001
    pcm=[round(v/peak*0.78*32767) for v in x]
    with wave.open(str(OUT/(name+".wav")),"wb") as w:
        w.setparams((1,2,RATE,0,"NONE","not compressed"))
        w.writeframes(struct.pack("<"+"h"*len(pcm),*pcm))
    manifest.append(dict(file=name+".wav",category=category,phrase=text,frames=len(pcm),adpcm_bytes=(len(pcm)+1)//2))
def noise():
    return rng.uniform(-1,1)
def voice(name,phrase,pitch,speed):
    with tempfile.TemporaryDirectory() as td:
        a=Path(td)/"speech.wav"
        subprocess.run(["espeak","-v","en-us","-p",str(pitch),"-s",str(speed),"-w",str(a),phrase],check=True)
        raw=subprocess.check_output(["ffmpeg","-v","error","-i",str(a),"-af","highpass=f=300,lowpass=f=3100,acompressor=threshold=0.08:ratio=4","-ar",str(RATE),"-ac","1","-f","s16le","-"])
    src=struct.unpack("<"+"h"*(len(raw)//2),raw)
    # Controlled radio saturation and amplitude modulation. Original phrases only.
    x=[math.tanh(v/32768*2.8)*(0.87+0.13*math.sin(2*math.pi*43*i/RATE)) for i,v in enumerate(src)]
    save(name,x,"speech",phrase)
def metal(name,frequencies,decay,duration):
    x=[]
    phase=[rng.uniform(0,6.28) for _ in frequencies]
    for i in range(round(duration*RATE)):
        t=i/RATE
        s=sum(math.sin(2*math.pi*f*t+p)*math.exp(-t*decay*(1+j*.25))/(j+1) for j,(f,p) in enumerate(zip(frequencies,phase)))
        x.append(math.tanh(s+noise()*.4*math.exp(-t*80)))
    save(name,x,"mechanical synthesis")
voice("01-system-online","System online",32,145)
voice("02-no-signal","No signal",26,150)
voice("03-control-is-an-illusion","Control is an illusion",38,155)
voice("04-repeat-the-process","Repeat the process",30,160)
metal("05-relay", [710,1681,3910],38,.18)
metal("06-steel-door",[113,219,391,889,1703],9,.6)
metal("07-chain",[890,1633,2737,4013],16,.34)
metal("08-hydraulic",[57,119,333,734],7,.5)
banks=[]
for title,category in [("TRANSMISSION","speech"),("MACHINERY","mechanical synthesis")]:
    files=[m for m in manifest if m["category"]==category]
    total=sum(m["adpcm_bytes"] for m in files)
    assert total<=0x14000-512,(title,total)
    banks.append(dict(name=title,adpcm_bytes=total,capacity=0x14000-512,files=files))
(OUT/"manifest.json").write_text(json.dumps(dict(rate=RATE,banks=banks),indent=2)+"\n")
print("Generated 8 original samples; each bank fits one FM-1 user sample slot.")
for b in banks: print(b["name"],b["adpcm_bytes"],"/",b["capacity"])
