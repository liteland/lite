/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-21",
  "note": "Pure SSA v33 seed promoted from d40e965 (lib @ 109786f, lib/lite @ 136f931, tools @ a5e261f, docs @ 9746145, igniter @ 2895a9a; default SSA midend, zero -C/--set flags). Includes PU-154-2P0..2P6, PU-155-3, INC-20261220-04/05, INC-20261221-01B mir-to-ssa.lt mut-ref ABI fix, call 8724 remap fix, and fn[3891] ssaWasmIfBlockType multi-value if-result fix. H2==H3 compiler.c 43,165,487 B (41.17 MiB, 0 diffs, 0 -Werror warnings) and W0==W1==W2==W3 compiler.wasm 18,534,637 B (17.68 MiB raw / 5,025,448 B / 4.79 MiB gzip -9, 0 diffs, validate=true, defFns=8,200, maxFnLocals=653, maxFnLocalGroups=61, maxFnBodyBytes=137,930). Gates verified: 3-way sum-loop.lts parity, option-simd-soa.lts (validate=true, exact 5 43 100 0 0 0), and site-learn.lts real-stdin JSON proof (exit 0, 7,421 B valid JSON, 0 B stderr). Prior v30 follow-ups (-C OptConfig dispatch and cc -O0 stack size) were not re-tested in v33.",
  "igniterSha256": "6e877b0d882b4f25bbe6f6d71c1498d3d2dfbb8687972339e94e97d60eca5a70",
  "sourceSha256": "3ba9f0238c06ef92fa5f22b6669e602c7491d8c51713066206c47ce736bddc47",
  "artifactSha256": "c1321b4bd9bc4f886b763c8a6e5fa4c152d17297b7e63d139b7e0173e8e62df5",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "c1321b4bd9bc4f886b763c8a6e5fa4c152d17297b7e63d139b7e0173e8e62df5",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "709fc186f5e98801d375231274f6be82edc1dab2db1508b32f1b65dfc3d633ec",
} as const;
