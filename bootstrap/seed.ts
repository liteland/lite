/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-13",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "98614e3c3e45298449835aa633ad86e46f263ac7bf81fb2889b88b09cbcadcf8",
  "sourceSha256": "2320357db2bc83fd72f67af3216dbb3f383426520b7f131e7793a7f7c19aa782",
  "artifactSha256": "d86f109ec89a708aabef22e85ab520d5f4df953e9eb31945ec6dad984b110b4c",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "d86f109ec89a708aabef22e85ab520d5f4df953e9eb31945ec6dad984b110b4c",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "76656f304aeee01f7048c210210d15c4a07f352c8536356efb39be369c76f104",
} as const;
