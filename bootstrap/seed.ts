/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-16",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "2bcb81688b2df8f3cf64a0e22d14a4ae92cbac451694c89b681847f166c6e8fd",
  "sourceSha256": "3cd174304ce5ca48323f7f4d504ad6e674565195768eef5cb0ed7a54d09f4791",
  "artifactSha256": "80426991c6c16ad9365be4bf2bd642ba47e1bf5743ea66911e931d7354c3105d",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "80426991c6c16ad9365be4bf2bd642ba47e1bf5743ea66911e931d7354c3105d",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "e2583daf245b4ea4bed0b17ef0aae00143d4fcf4cd5a9974c6e3cb9346e16c40",
} as const;
