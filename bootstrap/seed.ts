/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-14",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "98614e3c3e45298449835aa633ad86e46f263ac7bf81fb2889b88b09cbcadcf8",
  "sourceSha256": "c426f61df5d03a8aa892f975f5a022beb6c86a18ab9164f7ab479354e1eef09f",
  "artifactSha256": "f477de6226ebbdc4372d6b48f2ed550d811b3f2af493e7249748ffec3f97ac3b",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "f477de6226ebbdc4372d6b48f2ed550d811b3f2af493e7249748ffec3f97ac3b",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "bdd7d22ad55d9621c0ba103db994093d086380e8123c90169299aca5ab38fde6",
} as const;
