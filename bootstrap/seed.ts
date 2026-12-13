/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-13",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "ac2f139f8989780fe6a1d6ae3ba858df942b1c884c746c97f401395dc95aa1b4",
  "sourceSha256": "ae7ffa96f3df0e3af81b1d5e1c83105fc0fb9e025462eb2807f8cdcc5fc9d43b",
  "artifactSha256": "bf1f1fb51a9e509383ff781212a4eff9f32c5a203b53036f1987c4c851c863fe",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "bf1f1fb51a9e509383ff781212a4eff9f32c5a203b53036f1987c4c851c863fe",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "9b0099db13ecc3fdb11822750d644204a3f6ed3b8f6caa3461b5a4a4bed50d59",
} as const;
