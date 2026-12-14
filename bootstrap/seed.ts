/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-14",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "2bcb81688b2df8f3cf64a0e22d14a4ae92cbac451694c89b681847f166c6e8fd",
  "sourceSha256": "8536168939e054d0dcef4fc410498e0f7c66219421e0e7e6602f51f8352322ea",
  "artifactSha256": "0c7f9c8cd6d660d937578188381565e20e385406481654fc1a5bd7ef914a0ccf",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "0c7f9c8cd6d660d937578188381565e20e385406481654fc1a5bd7ef914a0ccf",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "60f111ce9ff77f2373c9deaccc742e61b6daff289d6a6331c111c29d4d87e747",
} as const;
