/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-13",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "ac2f139f8989780fe6a1d6ae3ba858df942b1c884c746c97f401395dc95aa1b4",
  "sourceSha256": "d8241ae1701ba2f9ff5c745c6a0e0e94bf413a563f7b06a4163297245d40bbd9",
  "artifactSha256": "d8d709c86b5eec6a9ae7e79433d904babe1f25de14e15330eeb301119a0f0184",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "d8d709c86b5eec6a9ae7e79433d904babe1f25de14e15330eeb301119a0f0184",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "cbdc91e4d996fe7170f07e720d71d9c03544bcf683a3e66e8c19f0df6469210e",
} as const;
