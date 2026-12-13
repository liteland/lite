/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-13",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "ac2f139f8989780fe6a1d6ae3ba858df942b1c884c746c97f401395dc95aa1b4",
  "sourceSha256": "ad3e32b19a88fdaa931694e309d4256e6f86f5c70da729679186c981400f2852",
  "artifactSha256": "e94f8aeb8566a9644b979b44903007edefbf941e42c1ea0d0ac3f23d15a39634",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "e94f8aeb8566a9644b979b44903007edefbf941e42c1ea0d0ac3f23d15a39634",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "ac2d5660f0e8981a61bdb1b2f682f784cf00e2edacfb4832132bda670f582b92",
} as const;
