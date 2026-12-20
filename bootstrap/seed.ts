/** Tracked Lite v2 C11 (`compiler.c`), Direct WASM (`compiler.wasm`), and lean Node igniter (`igniter.ts`) bootstrap snapshots and provenance. */
export const seed = {
  "compilerVersion": "v2",
  "entry": "lib/lite/compiler/root.lts",
  "target": "c",
  "artifact": "compiler.c",
  "recorded": "2026-12-20",
  "note": "Pure SSA default midend seed promoted from 4edbf77 (lib @ a172c9e, lib/lite @ e3159e8; zero -C/--set flags); C11 H2==H3 (47a36f0d, 48,788,197 B / 46.53 MiB, 0 cc -Werror warnings) and Direct WASM W0==W1==W2==W3 (d6c326f5, 19,743,183 B / 18.83 MiB, WebAssembly.validate=true) with 3-way byte-identical sum-loop parity (3fe1c0a7).",
  "igniterSha256": "6e877b0d882b4f25bbe6f6d71c1498d3d2dfbb8687972339e94e97d60eca5a70",
  "sourceSha256": "1e84d473b77f789152c9e9b011af46b8884875b4df75cb618b46e6ed431f300e",
  "artifactSha256": "47a36f0dedf22fd069abbaf62c2d26d937cd5d5f9d4e270d6ec0ba66253012a5",
  "cArtifact": "compiler.c",
  "cArtifactSha256": "47a36f0dedf22fd069abbaf62c2d26d937cd5d5f9d4e270d6ec0ba66253012a5",
  "wasmArtifact": "compiler.wasm",
  "wasmArtifactSha256": "d6c326f508735165a68bf19bc9d3ae46cf7ba01aaca36ed6af9bd4c87384acb0",
} as const;
