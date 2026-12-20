/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-20",
  "note": "Pure SSA v30 seed promoted from 93af4a0 (lib @ 6dd6f2c, lib/lite @ b11eb42, default SSA midend, zero -C/--set flags); H2==H3 (40.01 MiB, 0 diffs, 0 -Werror warnings) and W0==W1==W2==W3 (19.00 MiB, 0 diffs, validate=true). Fixes INC-20261220-02 sample/security gates: option-simd-soa.lts (validate=true, exact parity) and cross-module FieldOf<T> A/B/G (incl. private-field rejection). Open follow-ups: -C OptConfig dispatch crash (wasm-function[662]:0x9b2f8 / SIGSEGV) and cc -O0 >8 MiB default macOS stack (passes with -Wl,-stack_size,0x4000000).",
  "igniterSha256": "6e877b0d882b4f25bbe6f6d71c1498d3d2dfbb8687972339e94e97d60eca5a70",
  "sourceSha256": "a45fa48929179c867e34f2f0b05ffce61d99b8f3582b29e75b6559e13b3b2d7a",
  "artifactSha256": "c0dfca4db220ae3ec518f08c7eaf118c741f83c9acf469ba6d6eea2f7a90fc63",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "c0dfca4db220ae3ec518f08c7eaf118c741f83c9acf469ba6d6eea2f7a90fc63",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "fb23b8bce49d4fb772e3587892fed8c59237a545664824729231ecd912a465c0",
} as const;
