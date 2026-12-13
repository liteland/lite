/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-13",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "98614e3c3e45298449835aa633ad86e46f263ac7bf81fb2889b88b09cbcadcf8",
  "sourceSha256": "c5a120dec46a27e86a39a2fe8842d248675c57ee2652b46ab790daa1ab7408db",
  "artifactSha256": "eb531cba2f0999055ccfdc99e2ad2dc25fdbdb5ea663b7ec82e8a0a51327fb6d",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "eb531cba2f0999055ccfdc99e2ad2dc25fdbdb5ea663b7ec82e8a0a51327fb6d",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "78df2765f886e8152d9f096fa6cf2001e646e64a74ff0a403d57e5c0b6e3b953",
} as const;
