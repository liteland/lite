/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-21",
  "note": "Pure SSA v35 seed promoted from 4302539 (lib @ da14e3b, lib/lite @ ff98a98, site @ 2ac74ed, tools @ a5e261f, docs @ 9746145, igniter @ 2895a9a; default SSA midend, zero -C/--set flags). Includes full INC-20261221-04A/B/C/D: #export names, non-static exports, lt_entry_main, #ifndef LITE_GENERATED_H guard (04A); isHeapEnv ptr-width slots, sub-32b cast sign-extension, SSA LVM global allocation & PtrLoad fix (04B); OptConfig -C override & validation (04C/04D). H2==H3 compiler.c 43,195,579 B (41.19 MiB, 0 diffs, 0 -Wall -Wextra -Werror warnings; H1->H2 diff was only expected lt_fn__d_main -> lt_entry_main rename) and W0==W1==W2==W3 compiler.wasm 18,926,222 B (18.05 MiB raw / 5,122,901 B / 4.89 MiB gzip -9, 0 diffs, validate=true, defFns=8,199, maxFnLocals=653, maxFnLocalGroups=61, maxFnBodyBytes=139,023, 0 __rt_fp_* helpers/calls). Gates verified: #5 packed-nibble-codec.lts WASM==C11 parity (nibbles: 4 -1 6 0\\nflags: false true byte: 166 ver: 2\\n), #7 id:62/63 (-C icf=true -C wasm.localCoalesce=true exit 0, -C generics.strategy=mono -C generics.abiSharePrepass=false exit 0, -C inlineFanoutCap=-1 exit 2 [validation-failed]), #24 hello-play.lts --emit=c non-static __lite_play_onCanvasInit/__lite_play_onCanvasUpdate/lt_entry_main (W3==H3, 521,317 B), #27 --emit=h #ifndef LITE_GENERATED_H (W3==H3, 26,591 B) + run-lvm & debug-lvm steps=0 ok:true insp=14, option-simd-soa.lts WASM spec-true (5 43 100 1 4 10\\n), option-simd-batch PASS (100\\n), context-overload-audit PASS (prod#1:n=200\\ndefault#2:s=ready\\n), and site-learn real-stdin PASS (exit 0, 7,421 B valid JSON, 0 B stderr).",
  "igniterSha256": "6e877b0d882b4f25bbe6f6d71c1498d3d2dfbb8687972339e94e97d60eca5a70",
  "sourceSha256": "6e5e2a7746eeb5f5f225daa1276f0157a3f7edad8655bdf291b9a511f94fd915",
  "artifactSha256": "1e66e1b557fd66a1036983ba6bbc7e9f809536abe0a2acd2ef510529d72362f0",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "1e66e1b557fd66a1036983ba6bbc7e9f809536abe0a2acd2ef510529d72362f0",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "499fc4472001cf02e3b12c2018a2fc809d914f91859c15f863935541f41da91c",
} as const;
