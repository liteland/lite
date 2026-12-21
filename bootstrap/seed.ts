/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-21",
  "note": "Pure SSA v34 seed promoted from 8162cf1 (lib @ c918cc9, lib/lite @ 064824e, tools @ a5e261f, docs @ 9746145, igniter @ 2895a9a; default SSA midend, zero -C/--set flags). Includes INC-20261221-02B (ssaWasmOutlineFpHelpers OFF by default; 0 __rt_fp_* helpers/calls vs 368,067 in v33; sum-loop.lts emit=c median 3521.2 ms vs v33 4761.9 ms / v30 3495 ms, 1.35x faster; W1-W3 ~696.5s vs v33 ~923s) and INC-20261221-03B (dynamic-lane RT_SIMD_SCRATCH fallback + GlobalGet MemAggregate snapshot). H1==H2==H3 compiler.c 43,177,817 B (41.18 MiB, 0 diffs, 0 -Wall -Wextra -Werror warnings) and W0==W1==W2==W3 compiler.wasm 18,918,090 B (18.04 MiB raw / 5,064,183 B / 4.83 MiB gzip -9, 0 diffs, validate=true, defFns=8,196, maxFnLocals=653, maxFnLocalGroups=61, maxFnBodyBytes=139,023). Gates verified: 3-way sum-loop.lts parity, site-learn.lts real-stdin JSON proof (exit 0, 7,421 B valid JSON, 0 B stderr), workouts.systems.layout.option-simd-batch (100\\n), workouts.systems.contexts.context-overload-audit (prod#1:n=200\\ndefault#2:s=ready\\n), and option-simd-soa.lts WASM fixed to spec-true 5 43 100 1 4 10\\n (e7be4ad6f9124c01c351e0b26f18a2e8e9cd5ee1ab670389eb3b5fdb37235773, matching language/verifications/artifacts/examples/types/layout/option-simd-soa.json). Known follow-up: pre-existing C backend option-simd-soa.lts bug (5 43 100 0 0 0\\n; opt-simd-h3.c unchanged from v33 at 213,055 B).",
  "igniterSha256": "6e877b0d882b4f25bbe6f6d71c1498d3d2dfbb8687972339e94e97d60eca5a70",
  "sourceSha256": "1bea28b07bf2af3a041a422c18939f43fd0f107b8c501ab451ada4c52250884a",
  "artifactSha256": "030aea138df810cdc6f4ac646bea8092e22b556af2256a06fce60d4797b4a9f6",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "030aea138df810cdc6f4ac646bea8092e22b556af2256a06fce60d4797b4a9f6",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "69d5407b509039422d78be542f2e42774bf577875789b768395c38cca0436974",
} as const;
