/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-19",
  "note": "MIR bridge seed promoted from 622b038 (lib/lite @ 57a6cd3, temporarily compiled with default midend = .Mir; no -C/--set flags); C11 (compiler.c) and Direct WASM (compiler.wasm) reach 3-generation byte-identical fixed points (H2==H3, W0==W1==W2==W3) with byte-identical WASM-to-C11 cross-bootstrap parity (CROSS_C==H3).",
  "igniterSha256": "6e877b0d882b4f25bbe6f6d71c1498d3d2dfbb8687972339e94e97d60eca5a70",
  "sourceSha256": "3bb6f3888e9f2386ce918ba90ce872ee9787b543722af083d7972232832b4fb5",
  "artifactSha256": "3e868772173e3f9243687c89cf18eca8e85a07e03236f728c59b43aa39ec363a",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "3e868772173e3f9243687c89cf18eca8e85a07e03236f728c59b43aa39ec363a",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "b40607b2666af2072831e9a5a32f7aa33655d1947912599caf1958db7f879580",
} as const;
