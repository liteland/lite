/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-13",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "ac2f139f8989780fe6a1d6ae3ba858df942b1c884c746c97f401395dc95aa1b4",
  "sourceSha256": "ead7437058184e631bec087da9f11c7543c22f6da3067e7d5fabf12d58157f91",
  "artifactSha256": "0807c903f139aea35a05ecaf8cc5c8a94ad0ece84eb49a10b28be4f78784b876",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "0807c903f139aea35a05ecaf8cc5c8a94ad0ece84eb49a10b28be4f78784b876",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "4123225d9f6b495f04c388389667ffd411b46089ded6bd3a8bc88759de65fe9f",
} as const;
