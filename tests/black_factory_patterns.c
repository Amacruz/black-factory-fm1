/* SPDX-License-Identifier: GPL-3.0-only */
/* Render four original grooves using the native upstream sequencer and DSP.
 * This is a host audition tool, not a firmware feature or project writer. */
#define main hostsim_main
#include "hostsim.c"
#undef main
#include "black_factory_patterns.h"
#include <assert.h>

int main(int argc, char **argv)
{
    if (argc != 3) return 2;
    char *end;
    unsigned long index = strtoul(argv[1], &end, 10);
    if (*end || index >= sizeof BF_PATTERNS / sizeof BF_PATTERNS[0]) return 2;
    const bf_pattern_t *p = &BF_PATTERNS[index];
    host_tracks_init();
    dsu_defaults();
    memcpy(&dsu.k[0], BF_KITS[p->kit], sizeof(dsu_kit_t));
    dsu_fix_kit(&dsu.k[0]);
    song.g[G_BPM] = p->bpm;
    song.g[G_SWING] = p->swing;
    song.g[G_DRLVL] = 90;
    TDRUM->p[P_E0] = DRUM_SYN;
    TDRUM->p[P_SLEN] = 16;
    TDRUM->p[P_SDIV] = 2;
    for (uint32_t k = 0; k < 3; k++) {
        track_t *t = &trk[k];
        const bf_track_t *b = &p->track[k];
        assert(b->engine < NENGINES && b->preset < ENGINES[b->engine]->npresets);
        host_preset(t,b->engine,b->preset);
        t->p[P_LEVEL] = b->level;
        t->p[P_SGATE] = b->gate;
        t->p[P_SLEN] = 16;
        t->p[P_SDIV] = 2;
        for (uint32_t i = 0; i < 16; i++) {
            uint32_t n = 0;
            while (n < 4 && b->notes[i][n]) n++;
            put_step(t,i,n,b->notes[i],n ? ST_NOTE : ST_REST,i%4==0 ? SF_ACCENT : 0);
        }
    }
    for (uint32_t i = 0; i < 16; i++)
        for (uint32_t l = 0; l < 16; l++)
            if (p->drum[i] & (1u<<l))
                dstep_set(&TDRUM->dstep[i],l,i%4==0 ? LV_HARD : LV_NORM,0);
    uint32_t frames = (FS * 60u * 4u * 4u / p->bpm / CTL) * CTL;
    FILE *w = fopen(argv[2],"wb");
    if (!w) return 2;
    wav_hdr(w,frames);
    transport_req = 1;
    uint32_t clips=0,peak=0;
    uint64_t energy=0;
    for(uint32_t f=0; f<frames; f+=CTL) {
        int32_t o[2*CTL];
        mix_block(o,CTL);
        for(uint32_t i=0; i<2*CTL; i+=2) {
            for(uint32_t c=0; c<2; c++) {
                int64_t a=o[i+c];
                if(a<0) a=-a;
                if(a>32767) clips++;
                if(a>peak) peak=(uint32_t)a;
                energy+=(uint64_t)a;
            }
            wav_put(w,o[i],o[i+1]);
        }
    }
    fclose(w);
    printf("%s: %u frames, peak=%u, clipped=%u, mean absolute=%llu\n",p->name,frames,peak,clips,(unsigned long long)(energy/(2u*frames)));
    assert(peak>100 && energy>frames && clips==0);
    return 0;
}
