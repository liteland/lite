/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-17",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "2bcb81688b2df8f3cf64a0e22d14a4ae92cbac451694c89b681847f166c6e8fd",
  "sourceSha256": "7faddd4a1e2a6159564001eb4a149b3ffe826fb2c0f4becdcb8ae62188151c5c",
  "artifactSha256": "b62a03d49b54ca5d4f27ff9a2c796f2e15ec559a96527fcc14020d653c7c9ae8",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "b62a03d49b54ca5d4f27ff9a2c796f2e15ec559a96527fcc14020d653c7c9ae8",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "5c1b86aca38a833d98c16020b952cf326390fb2c1aa9e0169d311e9b935d8351",
} as const;
