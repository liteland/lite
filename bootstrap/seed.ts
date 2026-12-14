/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-14",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "2bcb81688b2df8f3cf64a0e22d14a4ae92cbac451694c89b681847f166c6e8fd",
  "sourceSha256": "e9a183c9ddb1cd13782987b6b5110097257981531b6b9d9c23f8af3c4616a862",
  "artifactSha256": "dcee4c90ce8fda65162d1a057b226b3eaf2fcaf86e1e7ffaaf2f4e8e6d4a5b9a",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "dcee4c90ce8fda65162d1a057b226b3eaf2fcaf86e1e7ffaaf2f4e8e6d4a5b9a",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "6959a406c27866a1299632ef2432ecb34aabb0297900f3a6a2af5c619cd632ee",
} as const;
