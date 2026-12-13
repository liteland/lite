/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-13",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "ac2f139f8989780fe6a1d6ae3ba858df942b1c884c746c97f401395dc95aa1b4",
  "sourceSha256": "635405e23666dd74348844d9502d1ed2328c9fde0948840ceecabaeac10fc6dd",
  "artifactSha256": "8fc4939483ce7c0fe0817289567e98d2aa5aa517f2612d7ad506b36ffb5a635e",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "8fc4939483ce7c0fe0817289567e98d2aa5aa517f2612d7ad506b36ffb5a635e",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "1b234570929dc12ce4e867f61d86fbdd23c476ff4b718e353fb48bc713993c7e",
} as const;
