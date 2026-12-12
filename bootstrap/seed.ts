/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-12",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "ac2f139f8989780fe6a1d6ae3ba858df942b1c884c746c97f401395dc95aa1b4",
  "sourceSha256": "d9b0e0a5d1da1a20d7fcb5be965381dc10268a4bca0a8eff574899a313f618ca",
  "artifactSha256": "2679af3f9f1e278d54e89f4937c3f65a89e3b2d30fd9760670e2332c77907d03",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "2679af3f9f1e278d54e89f4937c3f65a89e3b2d30fd9760670e2332c77907d03",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "797bdbabe4cf82a8c893fb6639a230c6bb00af82f4d7d8a86a3b938e25ad2c6e",
} as const;
