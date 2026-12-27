/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "seedVersion": 44,
  "seedLabel": "v44",
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-27",
  "note": "Pure SSA v44 seed promoted from 510dc46 (lib @ c2caea7, lib/lite @ d99b50a, site @ 4ca5410, tools @ efe8420, docs @ c7b83aa, igniter @ 2895a9a, bootstrap/seeds @ d547a72; plus uncommitted Option 1 + approved fixes in emit-c.lt, emit-llvm.lt, emit-wasm.lt, bootstrap/lite-wasm-host-core.ts, bootstrap/self-host-c.sh). Fixes: (1) emit-c.lt gates 9 string/float static helpers with bitmask + #if-depth filter (26 static helpers, 0 zero-ref, down from 5/32); (2) emit-c.lt ssaC11EmitMainEntry prefers $main (lt_entry_main) so module globals initialize before main(); (3) emit-llvm.lt drops marker-only .Drop symbol error and maps main -> lt_fn_main (pure probe clang -O2 PASS; pre-existing isHeapEnv FieldSet gap tracked); (4) bootstrap/lite-wasm-host-core.ts adds 1-line proc_run_exec_flat stub; (5) emit-wasm.lt fixes PtrLoad aliasing (List.popFront), loop-header BranchArgCopy memAggregate slots keyed by uncoalesced global bpIdx, and natural record field alignment (ssaWasmTypeAlign using td.byteAlign instead of min(8, byteSize), fixing FnState.opts 340 vs 344 mismatch that disabled SirOptions peepholes in wasm-gen1). Pure v42 lineage: C H2==H3==WC 26,713,753 B (26.71 MB / 25.48 MiB, 0 B diff, clang -O1 -Wall -Wextra -Werror, peak RSS 2,434.11 MiB emit-c / 2,480.39 MiB emit-wasm <= 2560 MiB) and W1==W2==W3 5,881,952 B (5.61 MiB raw / 2,392,229 B / 2.28 MiB gzip -9, 0 B diff, validate=true, defFns=5,141, fnsOver5KB=247, maxFnBodyBytes=66,457, wasmBytesPerFn=1,144). SIR parity lite-gen2==wasm-gen1 (200 LocalTee/TermTailCall, 0 diff lines). Differential backend parity 9/9 C11==WASM==LVM across -O0/-O2/-Oz [fib=144,sq=385,acc=18] + LLVM -O2 pure probe PASS.",
  "igniterSha256": "2b76d02a5f173fc92ba448029cf6b3908e58820c83785f0ce335959fe499335b",
  "sourceSha256": "84afdfdd2878d195974bfaa8c89d413e64c7a9e98035c783fc8a958121171d46",
  "artifactSha256": "4a8ec5c66b85f0a5281c109c3eaeaf7031db15a1daccc97b036aaa15a56788a9",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "4a8ec5c66b85f0a5281c109c3eaeaf7031db15a1daccc97b036aaa15a56788a9",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "c1b4424935ad070819081621273ed85267cddf85f4c2427aea43d714864a1909",
} as const;
