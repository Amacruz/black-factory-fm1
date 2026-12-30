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
5. Remaining scope: original drum kits, starter patterns, industrial color/theme and performance macros. Preserve compatibility and original credits.

No hardware-ready release yet.
