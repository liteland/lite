/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-13",
  "note": "Checked-in Lite v2 C11 (compiler.c) and Direct WASM (compiler.wasm) bootstrap compilers with lean Node igniter (igniter.ts); both reach 3-generation byte-identical fixed points and byte-identical cross-bootstrap C11 parity.",
  "igniterSha256": "98614e3c3e45298449835aa633ad86e46f263ac7bf81fb2889b88b09cbcadcf8",
  "sourceSha256": "ee992b4220041e61cf0b3deacbb2a7315f538cf981d980182ad26036fdd225e0",
  "artifactSha256": "a51652e47633312d43cbb5476784c2b2a19afbb1bc2e45145e518ab94ac4d213",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "a51652e47633312d43cbb5476784c2b2a19afbb1bc2e45145e518ab94ac4d213",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "d4c984a02dd0c73b4fcbdea3f6d12aff96af31026e5eeca661219a1a41bf0edc",
} as const;
