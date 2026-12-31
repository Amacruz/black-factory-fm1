# BLACK FACTORY / 0.1 development

Industrial groovebox firmware for M-VAVE FM-1. Based on SLOOP 2.8.5 (upstream commit bac9c05ea7627449405aa10e48da21d75b6c8c56), itself based on Felucca. GPL-3.0-only; retain all original notices and asset licenses. See README.md and LICENSING.md.

## Foundation changes
- About screen identifies BLACK FACTORY and credits SLOOP/Felucca.
- Eight new ANALOG and eight new DIGITAL factory patches, appended to engine tables and the global bank, not replacing existing factory indices. User presets accessed via linear MIDI program numbers shift by 16; dedicated bank 8 addressing remains unchanged.
- No changes to bootloader, flash layout, hardware drivers, USB protocol or DSP algorithms.
- Initial patch levels are provisional (new entries use the existing trim table's zero defaults). Names and table mapping checked statically; audio and firmware tests not yet run.

## Build and test gates
Follow BUILDING.md for toolchain/SDK prerequisites. On macOS the target compiler needs Docker linux/amd64. First build and test the unmodified baseline separately, then the development branch.
1. Run python3 tools/build_preview.py and tests/run_preview_tests.sh for host/browser parity.
2. Build with ./build.sh and run tests/run_tests.sh. Review new regression entries; use GOLDEN_UPDATE=1 only after audition and review, and never accept changed existing audio hashes blindly. Review CPU budgets, levels and memory. Regenerate preset trims using upstream tools/level_presets.py and repeat regression tests after intended changes.
3. Verify original factory preset IDs and favorites, MIDI bank addressing, existing projects/backups, editor, and UI layout on hardware.
4. Before flashing: export a complete SLOOP backup, retain a known-good release package and review upstream recovery instructions. Use a local installer for an experimental build, not the upstream public installer. No experimental binaries should be distributed before these gates.
5. Remaining scope: factory kit integration without renumbering saved kits, starter patterns, industrial color/theme and performance macros. Preserve compatibility and original credits.

No hardware-ready release yet.

## Build 0002 — IGNITION / MACHINE
- Original editable BODY 87 and DIRTY BR drum kits in `black-factory/kits/`. Import using the existing SLOOP web editor Drum Synth page into a backed-up SYN slot, then store and use the kit. No custom firmware needed for this step.
- `node tools/gen_black_factory_kits.mjs` regenerates both files deterministically and validates all 32 22-byte voices. Committed JSON matches generator output. This is structural validation, not audio or CPU validation.
- Factory integration deferred because changing DS_NKITS moves DRUM_USR, DRUM_PAIR and DRUM_SYN, breaking numeric project IDs without migration.
- Added a GitHub Actions host/wasm workflow; actual execution must be confirmed. This is not a target firmware build.

## Build 0003 — MACHINE validation
- Runs 7 and 8 passed native/browser parity and 48 original sound renders. All measured signals were non-silent, finite, bounded, with zero clipped samples in the test renders. Drum auditions isolate the voice on the kick pad; this is not a test of every physical pad mapping. DIRTY BR hats are quiet relative to the kick; level matching and subjective audition remain open.
- Audition artifact: https://github.com/Amacruz/black-factory-fm1/actions/runs/52853835200/artifacts/18282979344 (expires January 13, 2027).

## Build 0004 — CONTROL
- Four original one-bar grooves with three synth tracks and a drum track; source at black-factory/patterns/patterns.json.
- Generator makes sixteen single-track standard MIDI files (straight sixteenth-note grid, tempo meta event; swing is in the JSON/native demo, not baked into MIDI), plus native fixture data. Preset names, levels and kit selection are not encoded in the MIDI. The host renderer repeats each groove for four bars using the actual sequencer.
- CI generates and uploads pattern files and WAV demos. Await successful run and audition before calling this validated. These are not on-device factory pattern selectors or automatic writes to saved projects.
