/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-13",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "ac2f139f8989780fe6a1d6ae3ba858df942b1c884c746c97f401395dc95aa1b4",
  "sourceSha256": "b1d200680ea19b2ce12133fe8fda9368e18ea3c803091e6bf590147e77c12f8d",
  "artifactSha256": "52a90fa0c85623351be7123ffb7bb01f14505632ea9431336c0a2f81f006d2d5",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "52a90fa0c85623351be7123ffb7bb01f14505632ea9431336c0a2f81f006d2d5",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "f62551f3c9da51e4c11ae1a99a489155569b82c3b45017778431d229745785a1",
} as const;
