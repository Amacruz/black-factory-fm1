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
    if (argc != 3 && argc != 4) return 2;
    const int arranged = argc == 4 && !strcmp(argv[3], "--arranged");
    if (argc == 4 && !arranged) return 2;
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
    /* 32 bars: test the instruments in an evolving musical context.
     * Host-only automation, using the same levels, filters and drum steps a live player can edit. */
    const uint32_t bars = arranged ? 32u : 4u;
    uint32_t frames = (uint32_t)(((uint64_t)FS * 60u * 4u * bars / p->bpm / CTL) * CTL);
    FILE *w = fopen(argv[2],"wb");
    if (!w) return 2;
    wav_hdr(w,frames);
    transport_req = 1;
    uint32_t clips=0,peak=0;
    uint64_t energy=0;
    uint32_t previous_bar = 0xFFFFFFFFu;
    for(uint32_t f=0; f<frames; f+=CTL) {
        int32_t o[2*CTL];
        if (arranged) {
            const uint32_t bar = (uint32_t)((uint64_t)f * p->bpm / ((uint64_t)FS * 240u));
            if (bar != previous_bar) {
                previous_bar = bar;
                /* 1-4 machinery, 5-8 bass, 9-16 full groove,
                 * 17-20 breakdown, 21-28 return, 29-32 stripped outro. */
                const uint32_t active = bar < 4 ? 0u : bar < 8 ? 1u :
                    bar < 16 ? 7u : bar < 20 ? 6u : bar < 28 ? 7u :
                    bar < 30 ? 1u : 0u;
                for (uint32_t k=0;k<3;k++)
                    trk[k].p[P_LEVEL] = (active & (1u<<k)) ? p->track[k].level : 0;
                song.g[G_DRLVL] = bar >= 16 && bar < 18 ? 0 : bar >= 18 && bar < 20 ? 60 : 90;
                /* A recurring turnaround adds a metallic pickup and a snare variation.
                 * Restore the source pattern each bar, so no accumulated edits. */
                for(uint32_t i=0;i<16;i++) {
                    memset(&TDRUM->dstep[i],0,sizeof TDRUM->dstep[i]);
                    for(uint32_t l=0;l<16;l++)
                        if(p->drum[i] & (1u<<l))
                            dstep_set(&TDRUM->dstep[i],l,i%4==0 ? LV_HARD : LV_NORM,0);
                }
                if (bar%4==3 && bar<28 && bar!=15 && bar!=19) {
                    dstep_set(&TDRUM->dstep[14],7,LV_SOFT,0);
                    dstep_set(&TDRUM->dstep[15],2,LV_HARD,0);
                }
                printf("%s arrangement bar %u: active synths=0x%x drums=%d\n",
                    p->name,bar+1,active,song.g[G_DRLVL]);
            }
            /* Negative track filter values darken the bass in the build-up;
             * after the breakdown sweep back toward its original sound. */
            trk[0].p[P_TFLT] = bar>=4 && bar<8 ? (int16_t)(-28+7*(int32_t)(bar-4)) :
                bar>=20 && bar<24 ? (int16_t)(-22+7*(int32_t)(bar-20)) : 0;
        }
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
