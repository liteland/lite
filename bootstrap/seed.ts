/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-15",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "2bcb81688b2df8f3cf64a0e22d14a4ae92cbac451694c89b681847f166c6e8fd",
  "sourceSha256": "a1d1d7f903236e51de239610337c89086c476015ece4d657ace8c2927600b1d9",
  "artifactSha256": "f3fb245a4fc59995e294f5f6b37d4287ed66e800c9126a6b44027fcf4f8beaac",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "f3fb245a4fc59995e294f5f6b37d4287ed66e800c9126a6b44027fcf4f8beaac",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "93bddbf826d6c6f6ae38cb8f1f330e5a127f990c1740b464e5ebe82822052dff",
} as const;
