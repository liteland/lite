/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-12",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "f6a4a63b8b1fe6b389ffd5585beec4247dc353f64be3d62219b5e730ce63b24a",
  "sourceSha256": "6ddc7718405ecfc02aeb684924790e418c6de9d690b5ea62bbca829326542656",
  "artifactSha256": "60eacd11687740b659f8f0e36994bf70bec122f1b58bd55b208f7ff245293a84",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "60eacd11687740b659f8f0e36994bf70bec122f1b58bd55b208f7ff245293a84",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "efbf92be940299050c501ab13d257eb5ca2eb8108b4f5430392d4dc65e158e5b",
} as const;
