/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-21",
  "note": "Pure SSA v42 seed promoted from 5995861 (lib @ 0647b23, lib/lite @ f96006f, site @ 4f3e2ed, tools @ 54a74eb, docs @ d76d5a9, igniter @ 2895a9a; default SSA midend, zero -C/--set flags). Includes INC-20261221-07 entry-boundary finally/unwind trap fix (trap at WASM entry _start when panicking instead of unwind-returning 0). H1==H2 compiler.c 38,950,650 B (37.15 MiB, 0 diffs, 0 -Wall -Wextra -Werror warnings, cc -O1 134.34s) and W0==W1 compiler.wasm 17,021,592 B (16.23 MiB raw / 4,550,788 B / 4.34 MiB gzip -9, 0 diffs, validate=true, defFns=7,487, maxFnLocals=653, maxFnLocalGroups=61, maxFnBodyBytes=139,023, 0 __rt_fp_* helpers/calls). Gate 2 site/build.test.ts construct-level finally/unwind + playground worker.js E2E 2/2 PASS.",
  "igniterSha256": "6e877b0d882b4f25bbe6f6d71c1498d3d2dfbb8687972339e94e97d60eca5a70",
  "sourceSha256": "9d8bc3a8444d68e2b9735fea309acfb25e077d436d821f449f4d394bae1d3725",
  "artifactSha256": "2aff01995ac82da060ec58c996476366b0a1899ea3599b6d923a30067921276d",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "2aff01995ac82da060ec58c996476366b0a1899ea3599b6d923a30067921276d",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "36b7295c2ff7e44b7f34b3860c8dbc10c0da90d264f6862fe18a44037dada12d",
} as const;
