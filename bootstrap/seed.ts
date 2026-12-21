/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-21",
  "note": "Pure SSA v36 seed promoted from 0ad99a8 (lib @ 050ea0d, lib/lite @ 2007fea, site @ 4b4d5db, tools @ 54a74eb, docs @ 9746145, igniter @ 2895a9a; default SSA midend, zero -C/--set flags). Includes all 8 pre-purge differential fixes: PU-DIFF-BITPACKED (chained BitPacked bitOffset, narrow int masking, SSA BitPacked/SIMD), INC-20261221-05 (WASM32 canvas title decoding), PU-DIFF-WASM-PARITY (SSA BitPacked, #NoPanic BFS, integer pushF32Le), mir.lt:bitsToExactFloat64 (num.bitCast), PU-DIFF-LVM-PARITY (SSA LVM switch keys, vtableMethods, SimdOp laneTag, niche/inlineBytes layout, --no-alloc BFS), PU-DIFF-TRY-UNWIND (recoverable try/else unwind edges & trap propagation), PU-WIRE-LVM-CONFIG (compileFinalizedSsaToLvmWithConfig in driver & diff-gate), and PU-LVM-TRY-UNWIND (module-wide unwind panic gating & UnwindEdge clear/bool). H2==H3 compiler.c 43,546,818 B (41.53 MiB, 0 diffs, 0 -Wall -Wextra -Werror warnings) and W0==W1==W2==W3 compiler.wasm 19,068,735 B (18.19 MiB raw / 5,105,841 B / 4.87 MiB gzip -9, 0 diffs, validate=true, defFns=8,233, maxFnLocals=653, maxFnLocalGroups=61, maxFnBodyBytes=139,023, 0 __rt_fp_* helpers/calls). Gates verified: 14-case backend-differential-corpus.test.lts (11/14 all-backend parity including bitpacked_inrange=5020, bitpacked_wrapping=45668, try_recover_result=130, niche_sums=504, closure_vtable_generics=72, switch_dense_sparse_loops=440, memaggregate_returns=362, coro_generator_yield=500, negative_noalloc_attr/negative_nopanic_transitive/negative_noalloc_flag all REJECTED; simd_lanes_arith=68 on C11/Wasm32/Wasm64; utf8_str_views=5530 & collections_list_map_set=552 on Wasm32/LVM), packed-nibble-codec.lts WASM==C11 parity, option-simd-soa.lts WASM==C11 parity (5 43 100 1 4 10\\n), hello-play.lts --emit=c --no-entry non-static exports+lt_entry_main (W3==H3, 550,485 B) & --emit=h #ifndef LITE_GENERATED_H (W3==H3, 55,423 B), run-lvm & debug-lvm steps=0 ok:true insp=14, -C icf=true -C wasm.localCoalesce=true exit 0 (W3==H3), -C inlineFanoutCap=-1 exit 2 [validation-failed], and site-learn real-stdin PASS (exit 0, 27,959 B valid JSON, 0 B stderr).",
  "igniterSha256": "6e877b0d882b4f25bbe6f6d71c1498d3d2dfbb8687972339e94e97d60eca5a70",
  "sourceSha256": "0f80dc04242e9bd66b605d192f5279e7924c306f7a9f35e00aa49d43f3670246",
  "artifactSha256": "678d18ac009027e0452eba00ff619131551ac003aa47a09b1f15fc3429c65c6c",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "678d18ac009027e0452eba00ff619131551ac003aa47a09b1f15fc3429c65c6c",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "0b55babe833b2dc06e2d20327878130ec2402f50853bf15be530f6bf761c1e2f",
} as const;
