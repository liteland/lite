/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-21",
  "note": "Pure SSA v38 seed promoted from 4a32ac2 (lib @ 799c471, lib/lite @ 9ab00c9, site @ 4f3e2ed, tools @ 54a74eb, docs @ 9746145, igniter @ 2895a9a; default SSA midend, zero -C/--set flags). Includes INC-20261221-05B (sendPlayKey WASM32 16-byte lt_str struct), INC-20261221-05C (structural ICF floatVal/ops/fieldIdx hashing & comparison), and INC-20261221-05D (heap-allocate escaping isHeapEnv closure environments in SSA WASM). H1==H2 compiler.c 43,556,723 B (41.54 MiB, 0 diffs, 0 -Wall -Wextra -Werror warnings) and W0==W1 compiler.wasm 19,072,501 B (18.19 MiB raw / 5,107,096 B / 4.87 MiB gzip -9, 0 diffs, validate=true, defFns=8,233, maxFnLocals=653, maxFnLocalGroups=61, maxFnBodyBytes=139,023, 0 __rt_fp_* helpers/calls). Gate 2 site/build.test.ts emitted playground worker.js test 1/1 PASS.",
  "igniterSha256": "6e877b0d882b4f25bbe6f6d71c1498d3d2dfbb8687972339e94e97d60eca5a70",
  "sourceSha256": "1f1ad6b9e6486ff85703dc6faac39ffec84093ce15430725b2c82f29c96f9eb5",
  "artifactSha256": "f0d8c7bf611e5c0468211379dbbbc468a3af6545764b0662ca28b9a6eefea2df",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "f0d8c7bf611e5c0468211379dbbbc468a3af6545764b0662ca28b9a6eefea2df",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "d54309284dcd5e82ebab015e5a78efa8d7142163ab48f8b63c32d60107fc65a5",
} as const;
