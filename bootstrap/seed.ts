/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-13",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "ac2f139f8989780fe6a1d6ae3ba858df942b1c884c746c97f401395dc95aa1b4",
  "sourceSha256": "48ce33c38e701cc3b6f9e7155d6ea5b34797d342d8ac67b95db40603069ed7d5",
  "artifactSha256": "87f27fae36a56e1798355cb69f78e9ca22eee48eceb7b68b5c31227883c8cb29",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "87f27fae36a56e1798355cb69f78e9ca22eee48eceb7b68b5c31227883c8cb29",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "0c1b2e9625794b3469bd29c4a3bce00c0b4ea9c3740580df33590564373fc6c9",
} as const;
