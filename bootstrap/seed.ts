/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-21",
  "note": "Pure SSA v41 post-purge (-24k LOC) seed promoted from dc6fdaf (lib @ 99a7cf9, lib/lite @ 5b0d2fd, site @ 4f3e2ed, tools @ 54a74eb, docs @ d76d5a9, igniter @ 2895a9a; default SSA midend, zero -C/--set flags). Includes PU-154-2F1/2F2/2F3/2F4 legacy MIR backend/opt purge (-24,059 net LOC), INC-20261221-06 (#NoPanic AddrOf BFS fix), comptime SSA LVM global init/deref fix, pruned comptime if scalar-only materialization, SCCP *Overflow intrinsic fix, and emit-wasm #NoPanic UnwindCheck exemption. H2==H3 compiler.c 38,949,108 B (37.14 MiB, 0 diffs, 0 -Wall -Wextra -Werror warnings, cc -O1 130.10s) and W0==W1 compiler.wasm 17,021,061 B (16.23 MiB raw / 4,550,547 B / 4.34 MiB gzip -9, 0 diffs, validate=true, defFns=7,486, maxFnLocals=653, maxFnLocalGroups=61, maxFnBodyBytes=139,023, 0 __rt_fp_* helpers/calls). Gate 2A gym loop-item-capture starter/solution PASS; Gate 2B site/build.test.ts emitted playground worker.js test 1/1 PASS.",
  "igniterSha256": "6e877b0d882b4f25bbe6f6d71c1498d3d2dfbb8687972339e94e97d60eca5a70",
  "sourceSha256": "4ffc980cb62754b7fd28f111a7d7f17f29324a5a5ac29cf5263a2b692dff8e10",
  "artifactSha256": "9c05d6f7f2e0573c70f40d4551fc19528b5c75665c592dfeaad61202dc694722",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "9c05d6f7f2e0573c70f40d4551fc19528b5c75665c592dfeaad61202dc694722",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "940a9ae2079975043d1764d6da0457330a3470e8cd115aace7f8d13364f7f158",
} as const;
