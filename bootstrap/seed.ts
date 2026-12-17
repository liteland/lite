/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-17",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "2bcb81688b2df8f3cf64a0e22d14a4ae92cbac451694c89b681847f166c6e8fd",
  "sourceSha256": "b4ce0f368907b3de7ea88fa764b567277c09bfb4a6f6fd09f03deb1a8c22d6a8",
  "artifactSha256": "59d63d653ab00a56a87c52fce27dc50f99bec39d729e73a99a5aeb2daa56645f",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "59d63d653ab00a56a87c52fce27dc50f99bec39d729e73a99a5aeb2daa56645f",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "8c6cbbf2f604191cb54cb53f1f93896f551da6a8bbd866fef28032e3d11dc10e",
} as const;
