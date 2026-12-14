/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-14",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "2bcb81688b2df8f3cf64a0e22d14a4ae92cbac451694c89b681847f166c6e8fd",
  "sourceSha256": "f7b629ec59ee4b130587d4c4ad20c43ffec6b1a071b5ef7b7f63824cd748a8cb",
  "artifactSha256": "fd61a5c8d3720cd4e78c269eca5c6ad0185d61b913699dd5164aaa872545619d",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "fd61a5c8d3720cd4e78c269eca5c6ad0185d61b913699dd5164aaa872545619d",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "0bc95aba8d949ac37cc44efd28176b0d4647725d3adde34c2191f6abaffdb8b2",
} as const;
