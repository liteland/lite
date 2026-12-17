/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-17",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "6e877b0d882b4f25bbe6f6d71c1498d3d2dfbb8687972339e94e97d60eca5a70",
  "sourceSha256": "e1e85e5428bb9b1c647912c7e61ee90eae3ac12147e86c4fc21db5ac12d194d1",
  "artifactSha256": "d0c38657bca4659a2356e9e982a09045d23a40bd9c2d9bbc69ada65430853d04",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "d0c38657bca4659a2356e9e982a09045d23a40bd9c2d9bbc69ada65430853d04",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "61d86369bf0816ae020eefac6be08090c2fc38447de73f88183dabb7e9deffc8",
} as const;
