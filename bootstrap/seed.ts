/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-16",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "2bcb81688b2df8f3cf64a0e22d14a4ae92cbac451694c89b681847f166c6e8fd",
  "sourceSha256": "1fd88fc1385c3c4aaa975221e52432fcb7b8c024105febcc18e817ad3c899876",
  "artifactSha256": "15f7e80a7e632c502bb7efe29f63b650654d21d1388ad22581d230590a8970f1",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "15f7e80a7e632c502bb7efe29f63b650654d21d1388ad22581d230590a8970f1",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "a53cd4ea4afe98c03614c995e7e415109380dff34f02ad65cd7b1a62752e79c0",
} as const;
