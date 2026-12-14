/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-14",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "2bcb81688b2df8f3cf64a0e22d14a4ae92cbac451694c89b681847f166c6e8fd",
  "sourceSha256": "c6b18a5c0c39cceb4fc18530d4fa942fe2ed7bc5cc29b0c906f43a9e7d0b8c6a",
  "artifactSha256": "767bff954b133c751911cfc1f4d1f91b5164b46b99213b89a7ea1e0e41259178",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "767bff954b133c751911cfc1f4d1f91b5164b46b99213b89a7ea1e0e41259178",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "c33d87eddd9d114e4f21e1ef7cf8370c00e09f4a8a43ea991b94424834ea3fe3",
} as const;
