/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-16",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "2bcb81688b2df8f3cf64a0e22d14a4ae92cbac451694c89b681847f166c6e8fd",
  "sourceSha256": "f8acb797208941de978f8e13967b0978bcf8e93113b78aae228f09afa1e80cc1",
  "artifactSha256": "b387445a7ea80beac05b0f5ce69bef0668115bac203c66c426ed98fe02450686",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "b387445a7ea80beac05b0f5ce69bef0668115bac203c66c426ed98fe02450686",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "2e8fbdf809e87d5983cb222041fdee6fe76899efeca2d2c4e28d0ccd461786d5",
} as const;
