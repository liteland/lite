/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-15",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "2bcb81688b2df8f3cf64a0e22d14a4ae92cbac451694c89b681847f166c6e8fd",
  "sourceSha256": "302f2336acf79c589d37354ac56be2863631de414fe410364f9f647b125548fe",
  "artifactSha256": "e7c260689feb412f428008e7718a378e97d70515cb365373690239bb84c610d2",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "e7c260689feb412f428008e7718a378e97d70515cb365373690239bb84c610d2",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "4c4914bed916d4706ad36b4934633708bc7469bab587e006b7b92a440b4ce8ac",
} as const;
