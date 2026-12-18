/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-18",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "6e877b0d882b4f25bbe6f6d71c1498d3d2dfbb8687972339e94e97d60eca5a70",
  "sourceSha256": "290ee1cb12b7a448d73781fa8e5083343d4a9ad40823528e88657132fa95be3f",
  "artifactSha256": "39d503f42135e02336d2d218519c57ebef5baf1c18a0c60deaaa3e88afea7654",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "39d503f42135e02336d2d218519c57ebef5baf1c18a0c60deaaa3e88afea7654",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "43ccfc757dab42b72f2c04e02704ecb5d9ad7fb13a37ca80961f1f6ce39e526d",
} as const;
