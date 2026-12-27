#!/usr/bin/env sh
# Zero-Node.js native C11 + Direct-WASM 3-generation self-hosting fixed-point verification,
# seed.ts provenance validation, candidate promotion certification, and backend parity matrix.
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
CC_BIN="${CC:-}"
OUT_DIR=""
MODE="verify"
WITH_WASM=1
VERIFY_BACKENDS=0
BACKENDS_ONLY=0
COMPILER_BIN=""
STRICT_SEED=0
CHECK_CEILINGS=0
PROMOTE_SEEDS=0

# HARD LOCK #4 v44 ceilings (matched to tools/scripts/measure-gen1.sh divisors)
CEIL_WASM_BYTES=5924454    # <= 5.65 MiB (5.65 * 1048576)
CEIL_C_BYTES=27000000      # <= 27.0 MB  (27.0 * 1000000)

usage() {
    cat <<EOF
Usage: $0 [options]
  --out <dir>          Output directory for generation artifacts (default: temp dir)
  --cc <compiler>      C11 compiler binary (default: clang if available, else cc)
  --verify-only        Verify promoted seeds against seed.ts + 3-gen fixed points (default)
  --candidate          Certify candidate v44 Gen2==Gen3 convergence (C11 + WASM) without requiring match to old seed
  --promote            Run --candidate + ceiling checks + backend parity, then atomically copy Gen3 seeds
  --with-wasm          Enable Direct-WASM 3-gen convergence verification (default: enabled)
  --skip-wasm          Skip Direct-WASM 3-gen convergence (C11 + seed.ts hash checks still run)
  --verify-backends    Run differential parity matrix (C11 == WASM == LVM + LLVM smoke, -O0 == -O2 == -Oz)
  --backends-only      Run only --verify-backends using --compiler <bin> (or dist/bootstrap/litec)
  --compiler <bin>     Compiler binary to use with --backends-only
  --strict-seed        Enforce LITE_STRICT_SEED_BOOTSTRAP=1 pure seed lineage
  --check-ceilings     Enforce v44 seed size ceilings (WASM <= 5.65 MiB, C <= 27.0 MB)
  -h, --help           Show this help text
EOF
}

while [ $# -gt 0 ]; do
    case "$1" in
        --out)
            shift
            [ $# -gt 0 ] || { echo "self-host-c: missing path after --out" >&2; exit 2; }
            OUT_DIR="$1"
            ;;
        --cc)
            shift
            [ $# -gt 0 ] || { echo "self-host-c: missing compiler after --cc" >&2; exit 2; }
            CC_BIN="$1"
            ;;
        --verify-only)
            MODE="verify"
            PROMOTE_SEEDS=0
            ;;
        --candidate)
            MODE="candidate"
            WITH_WASM=1
            CHECK_CEILINGS=1
            ;;
        --promote)
            MODE="candidate"
            WITH_WASM=1
            VERIFY_BACKENDS=1
            CHECK_CEILINGS=1
            PROMOTE_SEEDS=1
            ;;
        --with-wasm)
            WITH_WASM=1
            ;;
        --skip-wasm)
            WITH_WASM=0
            ;;
        --verify-backends)
            VERIFY_BACKENDS=1
            ;;
        --backends-only)
            BACKENDS_ONLY=1
            VERIFY_BACKENDS=1
            ;;
        --compiler)
            shift
            [ $# -gt 0 ] || { echo "self-host-c: missing path after --compiler" >&2; exit 2; }
            COMPILER_BIN="$1"
            ;;
        --strict-seed)
            STRICT_SEED=1
            ;;
        --check-ceilings)
            CHECK_CEILINGS=1
            ;;
        -h|--help)
            usage
            exit 0
            ;;
        *)
            echo "self-host-c: unknown argument: $1" >&2
            usage >&2
            exit 2
            ;;
    esac
    shift
done

if [ "$STRICT_SEED" -eq 1 ]; then
    export LITE_STRICT_SEED_BOOTSTRAP=1
fi
if [ "${LITE_STRICT_SEED_BOOTSTRAP:-0}" = "1" ]; then
    STRICT_SEED=1
fi

if [ -z "$CC_BIN" ]; then
    if command -v clang >/dev/null 2>&1; then
        CC_BIN="clang"
    else
        CC_BIN="cc"
    fi
fi

# Guard stack size for unoptimized -O1 self-host compiler binaries on Linux
if [ "$(uname -s)" = "Linux" ]; then
    ulimit -s 65536 2>/dev/null || true
fi

CLEANUP=0
if [ -z "$OUT_DIR" ]; then
    OUT_DIR=$(mktemp -d "${TMPDIR:-/tmp}/lite-selfhost-c.XXXXXX")
    CLEANUP=1
else
    mkdir -p "$OUT_DIR"
fi

if [ "$CLEANUP" -eq 1 ]; then
    trap 'rm -rf "$OUT_DIR"' EXIT
fi

# Redirect selfhost driver telemetry into OUT_DIR so verification runs never dirty .agents/ledger/telemetry.jsonl.
export LITE_TELEMETRY_PATH="$OUT_DIR/telemetry.jsonl"

hash_file() {
    if command -v sha256sum >/dev/null 2>&1; then
        sha256sum "$1" | awk '{print $1}'
    elif command -v shasum >/dev/null 2>&1; then
        shasum -a 256 "$1" | awk '{print $1}'
    else
        echo "self-host-c: missing sha256sum or shasum" >&2
        exit 1
    fi
}

read_seed_field() {
    field="$1"
    file="$2"
    grep "\"$field\"" "$file" | head -n 1 | sed -E "s/.*\"$field\":[[:space:]]*\"([^\"]+)\".*/\1/" || true
}

validate_wasm_file() {
    wasm_path="$1"
    label="$2"
    if [ ! -s "$wasm_path" ]; then
        echo "self-host-c: FAIL ($label missing or empty: $wasm_path)" >&2
        exit 1
    fi
    if command -v node >/dev/null 2>&1; then
        if ! node -e '
            const fs = require("fs");
            const p = process.argv[1];
            const bytes = fs.readFileSync(p);
            if (!WebAssembly.validate(bytes)) {
                process.stderr.write("WebAssembly.validate failed for " + p + "\n");
                process.exit(1);
            }
        ' "$wasm_path"; then
            echo "self-host-c: FAIL ($label failed WebAssembly.validate)" >&2
            exit 1
        fi
    elif command -v wasm-validate >/dev/null 2>&1; then
        if ! wasm-validate "$wasm_path"; then
            echo "self-host-c: FAIL ($label failed wasm-validate)" >&2
            exit 1
        fi
    else
        echo "self-host-c: FAIL (neither node nor wasm-validate available to validate $label)" >&2
        exit 1
    fi
}

check_size_ceilings() {
    c_path="$1"
    w_path="$2"
    c_bytes=$(wc -c < "$c_path" | tr -d ' ')
    w_bytes=$(wc -c < "$w_path" | tr -d ' ')
    c_mb=$(awk -v b="$c_bytes" 'BEGIN { printf "%.2f", b / 1000000 }')
    w_mib=$(awk -v b="$w_bytes" 'BEGIN { printf "%.2f", b / 1048576 }')
    echo "  ceiling check: compiler.c=${c_bytes} B (${c_mb} MB <= 27.00 MB), compiler.wasm=${w_bytes} B (${w_mib} MiB <= 5.65 MiB)"
    if [ "$c_bytes" -gt "$CEIL_C_BYTES" ]; then
        echo "self-host-c: FAIL (compiler.c ${c_bytes} B exceeds v44 ceiling ${CEIL_C_BYTES} B / 27.0 MB)" >&2
        exit 1
    fi
    if [ "$w_bytes" -gt "$CEIL_WASM_BYTES" ]; then
        echo "self-host-c: FAIL (compiler.wasm ${w_bytes} B exceeds v44 ceiling ${CEIL_WASM_BYTES} B / 5.65 MiB)" >&2
        exit 1
    fi
}

run_wasm_compile() {
    wasm_compiler="$1"
    emit_mode="$2"
    input_lts="$3"
    out_path="$4"
    node --stack-size=8192 --max-old-space-size=2048 --experimental-strip-types \
        "$ROOT/bootstrap/compiler-wasm-host.ts" "$wasm_compiler" \
        "$LITE_OPT" "--emit=$emit_mode" --no-cache --root "$ROOT" "$input_lts" -o "$out_path"
}

run_backend_parity() {
    compiler="$1"
    if [ ! -x "$compiler" ]; then
        echo "self-host-c: FAIL (--verify-backends compiler not executable: $compiler)" >&2
        exit 1
    fi
    if ! command -v node >/dev/null 2>&1; then
        echo "self-host-c: FAIL (--verify-backends requires node for WASM execution)" >&2
        exit 1
    fi

    pdir="$OUT_DIR/backend-parity"
    rm -rf "$pdir"
    mkdir -p "$pdir"
    probe="$pdir/probe.lts"
    cat > "$probe" <<'LTS'
fib := fn(n: Int): Int {
    if n <= 1 { return n; }
    return fib(n - 1) + fib(n - 2);
};

sumSquares := fn(limit: Int): Int {
    var acc := 0;
    var i := 1;
    loop i <= limit {
        acc = acc + (i * i);
        i = i + 1;
    }
    acc
};

classify := fn(x: Int): String {
    if x % 15 == 0 { return "fizzbuzz"; }
    if x % 3 == 0 { return "fizz"; }
    if x % 5 == 0 { return "buzz"; }
    x.toText()
};

main := fn(): Unit {
    f := fib(12);
    s := sumSquares(10);
    var acc := 0;
    var i := 1;
    loop i <= 6 {
        lbl := classify(i);
        if lbl == "fizz" { acc = acc + 3; }
        else if lbl == "buzz" { acc = acc + 5; }
        else { acc = acc + i; }
        i = i + 1;
    }
    io.outputLine("fib=" + f.toText() + ",sq=" + s.toText() + ",acc=" + acc.toText());
};

main();

io := import "core/io";
{ Int } := import "type/int";
{ String } := import "type/string";
{ Unit } := import "type/unit";
LTS

    b_cflags="-std=c11 -O1"
    if [ "$(uname -s)" = "Linux" ]; then
        b_cflags="-std=c11 -D_DEFAULT_SOURCE -O1"
    fi

    echo "self-host-c: differential backend parity matrix (C11 == WASM == LVM, -O0 == -O2 == -Oz + LLVM/native smoke)..."
    ref_out=""
    for opt in -O0 -O2 -Oz; do
        # C11
        c_src="$pdir/probe${opt}.c"
        c_bin="$pdir/probe${opt}.bin"
        c_out_file="$pdir/probe${opt}.c.out"
        "$compiler" "$opt" --emit=c --no-cache --root "$ROOT" "$probe" -o "$c_src"
        "$CC_BIN" $b_cflags "$c_src" -o "$c_bin"
        "$c_bin" > "$c_out_file"
        c_out=$(cat "$c_out_file")

        # WASM
        w_art="$pdir/probe${opt}.wasm"
        w_out_file="$pdir/probe${opt}.wasm.out"
        "$compiler" "$opt" --emit=wasm --no-cache --root "$ROOT" "$probe" -o "$w_art"
        validate_wasm_file "$w_art" "parity probe ${opt} wasm"
        node --experimental-strip-types "$ROOT/bootstrap/compiler-wasm-host.ts" "$w_art" > "$w_out_file"
        w_out=$(cat "$w_out_file")

        # LVM
        lvm_out_file="$pdir/probe${opt}.lvm.out"
        "$compiler" "$opt" --run-lvm --no-cache --root "$ROOT" "$probe" > "$lvm_out_file"
        lvm_out=$(cat "$lvm_out_file")

        if [ -z "$ref_out" ]; then
            ref_out="$c_out"
        fi
        if [ "$c_out" != "$ref_out" ] || [ "$w_out" != "$ref_out" ] || [ "$lvm_out" != "$ref_out" ]; then
            echo "self-host-c: FAIL (differential parity mismatch at $opt)" >&2
            echo "  ref:  [$ref_out]" >&2
            echo "  C11:  [$c_out]" >&2
            echo "  WASM: [$w_out]" >&2
            echo "  LVM:  [$lvm_out]" >&2
            exit 1
        fi
        echo "  parity $opt: C11 == WASM == LVM == [$c_out]"
    done

    # LLVM/native smoke at -O2 (pure non-isHeapEnv probe; tracks pre-existing isHeapEnv FieldSet gap in emit-llvm.lt)
    ll_probe="$pdir/probe-llvm.lts"
    cat > "$ll_probe" <<'LTS'
fib := fn(n: Int): Int {
    if n <= 1 { return n; }
    return fib(n - 1) + fib(n - 2);
};
sumSquares := fn(limit: Int): Int {
    var acc := 0;
    var i := 1;
    loop i <= limit {
        acc = acc + (i * i);
        i = i + 1;
    }
    acc
};
main := fn(): Unit {
    f := fib(12);
    s := sumSquares(10);
    if f =!= 144 { fail := 1 / 0; _ := fail; }
    if s =!= 385 { fail2 := 1 / 0; _ := fail2; }
};
main();
{ Int } := import "type/int";
{ Unit } := import "type/unit";
LTS
    ll_file="$pdir/probe-O2.ll"
    "$compiler" -O2 --emit=llvm --no-cache --root "$ROOT" "$ll_probe" -o "$ll_file"
    if [ ! -s "$ll_file" ]; then
        echo "self-host-c: FAIL (LLVM smoke emitted empty $ll_file)" >&2
        exit 1
    fi
    if command -v clang >/dev/null 2>&1; then
        ll_rt="$pdir/llvm-rt.c"
        ll_bin="$pdir/probe-O2.llvm.bin"
        cat > "$ll_rt" <<'EOF'
#include <stdlib.h>
void lt_panic(const void *p, long long n) { (void)p; (void)n; abort(); }
EOF
        if clang -Wno-override-module -O2 "$ll_file" "$ll_rt" -o "$ll_bin" 2>"$pdir/llvm-clang.err"; then
            "$ll_bin"
            echo "  parity LLVM/native (-O2 clang, pure probe fib(12)==144 && sq(10)==385): PASS"
        else
            echo "self-host-c: FAIL (LLVM smoke failed to compile $ll_file)" >&2
            tail -20 "$pdir/llvm-clang.err" >&2 || true
            exit 1
        fi
    else
        echo "  parity LLVM (-O2 emit only, no clang): $(wc -c < "$ll_file" | tr -d ' ') bytes"
    fi
    echo "self-host-c: PASS (differential backend parity matrix)"
}

if [ "$BACKENDS_ONLY" -eq 1 ]; then
    if [ -z "$COMPILER_BIN" ]; then
        COMPILER_BIN="$ROOT/dist/bootstrap/litec"
    fi
    run_backend_parity "$COMPILER_BIN"
    exit 0
fi

SEED_C="$ROOT/bootstrap/seeds/compiler.c"
SEED_C_DIR="$ROOT/bootstrap/seeds/c"
SEED_WASM="$ROOT/bootstrap/seeds/compiler.wasm"
SEED_TS="$ROOT/bootstrap/seed.ts"
C_ROOT="$ROOT/lib/lite/compiler/root.lts"

if [ ! -f "$SEED_TS" ]; then
    echo "self-host-c: missing seed manifest: $SEED_TS" >&2
    exit 1
fi
if [ ! -f "$SEED_C" ]; then
    echo "self-host-c: missing tracked bootstrap unity collector: $SEED_C" >&2
    exit 1
fi
if [ ! -d "$SEED_C_DIR" ]; then
    echo "self-host-c: missing tracked bootstrap shard dir: $SEED_C_DIR" >&2
    exit 1
fi
if [ ! -f "$SEED_WASM" ]; then
    echo "self-host-c: missing tracked bootstrap WASM seed: $SEED_WASM" >&2
    exit 1
fi

if ! command -v node >/dev/null 2>&1; then
    echo "self-host-c: node is required to parse and verify cShards in $SEED_TS" >&2
    exit 1
fi

verify_seed_bundle() {
    node - "$ROOT" "$1" <<'NODE'
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const [root, outManifest] = process.argv.slice(2);
const seedTs = path.join(root, "bootstrap/seed.ts");
const seedsDir = path.join(root, "bootstrap/seeds");
const cDir = path.join(seedsDir, "c");
const shaFile = (p) => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
const shaStr = (s) => crypto.createHash("sha256").update(s, "utf8").digest("hex");
const raw = fs.readFileSync(seedTs, "utf8");
const field = (k) => { const m = new RegExp(`"${k}"\\s*:\\s*"([^"]*)"`).exec(raw); return m ? m[1] : ""; };
const cArt = field("cArtifactSha256");
const cBundle = field("cBundleSha256");
const wArt = field("wasmArtifactSha256");
if (!/^[0-9a-f]{64}$/.test(cArt) || !/^[0-9a-f]{64}$/.test(cBundle) || !/^[0-9a-f]{64}$/.test(wArt)) {
  throw new Error("missing or invalid cArtifactSha256/cBundleSha256/wasmArtifactSha256 in seed.ts");
}
if (shaFile(path.join(seedsDir, "compiler.c")) !== cArt) {
  throw new Error("bootstrap/seeds/compiler.c hash mismatch against seed.ts");
}
if (shaFile(path.join(seedsDir, "compiler.wasm")) !== wArt) {
  throw new Error("bootstrap/seeds/compiler.wasm hash mismatch against seed.ts");
}
const m = /"cShards"\s*:\s*\[/.exec(raw);
if (!m) throw new Error("missing cShards array in seed.ts");
let depth = 0, inStr = false, esc = false, end = -1;
const start = m.index + m[0].length - 1;
for (let i = start; i < raw.length; i++) {
  const ch = raw[i];
  if (inStr) { if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === "\"") inStr = false; continue; }
  if (ch === "\"") inStr = true;
  else if (ch === "[") depth++;
  else if (ch === "]") { if (--depth === 0) { end = i; break; } }
}
if (end < 0) throw new Error("unterminated cShards array in seed.ts");
const shards = JSON.parse(raw.slice(start, end + 1));
if (!Array.isArray(shards) || shards.length === 0) throw new Error("empty cShards array in seed.ts");
const seen = new Set();
const lines = [];
const absPaths = [];
for (const s of shards) {
  if (!s || typeof s.path !== "string" || typeof s.sha256 !== "string") throw new Error("invalid cShards entry");
  if (!s.path.startsWith("c/") || !s.path.endsWith(".c.seed") || s.path.includes("..") || s.path.includes("\\") || s.path.startsWith("/") || s.path.slice(2).includes("/")) {
    throw new Error("invalid shard path: " + s.path);
  }
  if (!/^[0-9a-f]{64}$/.test(s.sha256)) throw new Error("invalid shard sha256: " + s.path);
  if (seen.has(s.path)) throw new Error("duplicate shard path: " + s.path);
  const abs = path.join(seedsDir, s.path);
  if (shaFile(abs) !== s.sha256) throw new Error("shard hash mismatch: " + s.path);
  seen.add(s.path);
  lines.push(`${s.path}:${s.sha256}\n`);
  absPaths.push(abs);
}
const disk = fs.readdirSync(cDir).filter((f) => f.endsWith(".c.seed")).map((f) => `c/${f}`);
for (const d of disk) {
  if (!seen.has(d)) throw new Error("unlisted shard file in bootstrap/seeds/c: " + d);
}
if (disk.length !== seen.size) throw new Error("bootstrap/seeds/c shard count mismatch");
const sortedLines = [...lines].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).join("");
if (shaStr(sortedLines) !== cBundle) throw new Error("cBundleSha256 mismatch");
fs.writeFileSync(outManifest, absPaths.join("\n") + "\n", "utf8");
NODE
}

SEED_SHARD_MANIFEST="$OUT_DIR/seed-shards.txt"
if ! verify_seed_bundle "$SEED_SHARD_MANIFEST"; then
    echo "self-host-c: FAIL (sharded seed bundle verification failed)" >&2
    exit 1
fi

SEED_HASH=$(hash_file "$SEED_C")
SEED_BUNDLE_HASH=$(read_seed_field "cBundleSha256" "$SEED_TS")
SEED_WASM_HASH=$(hash_file "$SEED_WASM")
validate_wasm_file "$SEED_WASM" "tracked bootstrap/seeds/compiler.wasm"

resolve_cc_jobs() {
    if [ -n "${LITE_MAX_JOBS:-}" ]; then
        printf '%s' "$LITE_MAX_JOBS"
        return 0
    fi
    vcpu=$(nproc 2>/dev/null || sysctl -n hw.ncpu 2>/dev/null || echo 4)
    ram_gib=0
    if [ -r /proc/meminfo ]; then
        mem_kb=$(awk '/^MemTotal:/ {print $2; exit}' /proc/meminfo 2>/dev/null || echo 0)
        ram_gib=$(( (mem_kb + 524288) / 1048576 ))
    elif [ "$(uname -s)" = "Darwin" ]; then
        mem_b=$(sysctl -n hw.memsize 2>/dev/null || echo 0)
        ram_gib=$(( (mem_b + 536870912) / 1073741824 ))
    fi
    cap=4
    if [ "$ram_gib" -ge 22 ]; then cap=12
    elif [ "$ram_gib" -gt 16 ]; then cap=6
    fi
    jobs="$vcpu"
    [ "$jobs" -gt "$cap" ] && jobs="$cap"
    [ "$jobs" -lt 1 ] && jobs=1
    printf '%s' "$jobs"
}

resolve_obj_cache_dir() {
    if [ -n "${LITE_OBJ_CACHE_DIR:-}" ]; then
        printf '%s' "$LITE_OBJ_CACHE_DIR"
        return 0
    fi
    if [ -n "${LITE_CACHE_DIR:-}" ]; then
        printf '%s/obj-cache' "$LITE_CACHE_DIR"
        return 0
    fi
    gcommon=$(git -C "$ROOT" rev-parse --git-common-dir 2>/dev/null || true)
    if [ -n "$gcommon" ]; then
        case "$gcommon" in
            /*) printf '%s/.lite-cache/obj-cache' "$gcommon" ;;
            *) printf '%s/%s/.lite-cache/obj-cache' "$ROOT" "$gcommon" ;;
        esac
        return 0
    fi
    printf '%s/.lite-cache/obj-cache' "$ROOT"
}

compute_dir_bundle_hash() {
    node - "$1" <<'NODE'
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const cDir = process.argv[2];
const shaFile = (p) => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
const shaStr = (s) => crypto.createHash("sha256").update(s, "utf8").digest("hex");
const files = fs.readdirSync(cDir).filter((f) => f.endsWith(".c.seed")).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
if (files.length === 0) throw new Error("no .c.seed files in " + cDir);
const lines = files.map((f) => `c/${f}:${shaFile(path.join(cDir, f))}\n`).join("");
process.stdout.write(shaStr(lines));
NODE
}

finalize_sharded_gen() {
    gen_dir="$1"
    raw_dir="$2"
    raw_out="$3"
    compat_c="$4"
    c_sub="$gen_dir/c"
    rm -rf "$c_sub"
    mkdir -p "$c_sub"
    node - "$raw_dir" "$c_sub" "$gen_dir/compiler.c" "$compat_c" <<'NODE'
const fs = require("fs");
const path = require("path");
const [rawDir, cSub, collectorPath, compatC] = process.argv.slice(2);
const files = fs.readdirSync(rawDir).filter((f) => f.endsWith(".c"));
const rtIdx = files.indexOf("lt_runtime.c");
if (rtIdx < 0) throw new Error("missing lt_runtime.c in " + rawDir);
const codeShards = files.filter((f) => f !== "lt_runtime.c").sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
const ordered = ["lt_runtime.c", ...codeShards];
const includes = [];
for (const f of ordered) {
  const dstName = `${f}.seed`;
  fs.copyFileSync(path.join(rawDir, f), path.join(cSub, dstName));
  includes.push(`#include "c/${dstName}"`);
}
const collector = [
  "/* Generated by LiteScript C11 Unity Collector (PU-CSH-4) */",
  "#ifndef LT_UNITY_BUILD",
  "#define LT_UNITY_BUILD 1",
  "#endif",
  ...includes,
  ""
].join("\n");
fs.writeFileSync(collectorPath, collector, "utf8");
if (compatC) fs.writeFileSync(compatC, collector, "utf8");
NODE
    rm -rf "$raw_dir" "$raw_out" "${raw_out}.shards"
}

seed_c_total_bytes() {
    node - "$1" "$2" <<'NODE'
const fs = require("fs");
const path = require("path");
const [collectorPath, cDir] = process.argv.slice(2);
let total = fs.statSync(collectorPath).size;
for (const f of fs.readdirSync(cDir)) {
  if (f.endsWith(".c.seed")) total += fs.statSync(path.join(cDir, f)).size;
}
process.stdout.write(String(total));
NODE
}

compile_shards_parallel() {
    c_dir="$1"
    out_bin="$2"
    obj_cache=$(resolve_obj_cache_dir)
    mkdir -p "$obj_cache"
    jobs=$(resolve_cc_jobs)
    cc_ver=$("$CC_BIN" --version 2>/dev/null | head -n1 || echo "$CC_BIN")
    cc_sig=$(printf '%s\n%s\n%s\n' "$CC_BIN" "$cc_ver" "$CFLAGS" | (sha256sum 2>/dev/null || shasum -a 256) | awk '{print $1}')

    link_flags="$CC_OPT"
    if [ "$(uname -s)" = "Linux" ] && "$CC_BIN" --version 2>/dev/null | grep -qi clang && command -v ld.lld >/dev/null 2>&1; then
        link_flags="$CC_OPT -fuse-ld=lld"
    fi

    node - "$CC_BIN" "$CFLAGS" "$link_flags" "$c_dir" "$out_bin" "$obj_cache" "$cc_sig" "$jobs" <<'NODE'
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawn } = require("child_process");
const [ccBin, cflagsStr, linkFlagsStr, cDir, outBin, objCache, ccSig, jobsStr] = process.argv.slice(2);
const cflags = cflagsStr.trim().split(/\s+/).filter(Boolean);
const linkFlags = linkFlagsStr.trim().split(/\s+/).filter(Boolean);
const jobs = Math.max(1, Number.parseInt(jobsStr, 10) || 4);
const shaFile = (p) => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
const shaStr = (s) => crypto.createHash("sha256").update(s, "utf8").digest("hex");
const isValidObj = (o) => {
  const m = o + ".sha256";
  if (!fs.existsSync(o) || !fs.existsSync(m)) return false;
  const want = fs.readFileSync(m, "utf8").trim();
  return /^[0-9a-f]{64}$/.test(want) && shaFile(o) === want;
};
const files = fs.readdirSync(cDir).filter((f) => f.endsWith(".c.seed")).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
const ordered = files.includes("lt_runtime.c.seed")
  ? ["lt_runtime.c.seed", ...files.filter((f) => f !== "lt_runtime.c.seed")]
  : files;
const allObjs = [];
const misses = [];
const seen = new Set();
const stamp = `${process.pid}-${Date.now()}`;
for (let i = 0; i < ordered.length; i++) {
  const src = path.join(cDir, ordered[i]);
  const key = shaStr(`${ccSig}\n${shaFile(src)}`).slice(0, 32);
  const obj = path.join(objCache, `${key}.o`);
  allObjs.push(obj);
  if (!isValidObj(obj) && !seen.has(key)) {
    seen.add(key);
    misses.push({ src, obj, tmp: path.join(objCache, `.tmp-${key}-${stamp}-${i}.o`) });
  }
}
const runOne = (cmd, args) => new Promise((res, rej) => {
  const p = spawn(cmd, args, { stdio: ["ignore", "inherit", "inherit"] });
  p.on("error", rej);
  p.on("close", (code) => (code === 0 ? res() : rej(new Error(`${cmd} exited ${code}`))));
});
(async () => {
  let idx = 0;
  let firstErr = null;
  const workers = Array.from({ length: Math.min(jobs, Math.max(1, misses.length)) }, async () => {
    while (firstErr === null) {
      const i = idx++;
      if (i >= misses.length) break;
      const m = misses[i];
      try {
        await runOne(ccBin, [...cflags, "-c", "-x", "c", m.src, "-o", m.tmp]);
        const s = shaFile(m.tmp);
        fs.writeFileSync(m.tmp + ".sha256", s + "\n", "utf8");
        fs.renameSync(m.tmp, m.obj);
        fs.renameSync(m.tmp + ".sha256", m.obj + ".sha256");
      } catch (e) {
        try { fs.rmSync(m.tmp, { force: true }); } catch {}
        try { fs.rmSync(m.tmp + ".sha256", { force: true }); } catch {}
        if (firstErr === null) firstErr = e;
      }
    }
  });
  await Promise.all(workers);
  if (firstErr !== null) throw firstErr;
  await runOne(ccBin, [...linkFlags, ...allObjs, "-o", outBin]);
})().catch((e) => {
  console.error("self-host-c: " + (e && e.message ? e.message : String(e)));
  process.exit(1);
});
NODE
}

check_size_ceilings_sharded() {
    collector_path="$1"
    c_dir="$2"
    w_path="$3"
    c_bytes=$(seed_c_total_bytes "$collector_path" "$c_dir")
    w_bytes=$(wc -c < "$w_path" | tr -d ' ')
    c_mb=$(awk -v b="$c_bytes" 'BEGIN { printf "%.2f", b / 1000000 }')
    w_mib=$(awk -v b="$w_bytes" 'BEGIN { printf "%.2f", b / 1048576 }')
    echo "  ceiling check: compiler.c+c/*.c.seed=${c_bytes} B (${c_mb} MB <= 27.00 MB), compiler.wasm=${w_bytes} B (${w_mib} MiB <= 5.65 MiB)"
    if [ "$c_bytes" -gt "$CEIL_C_BYTES" ]; then
        echo "self-host-c: FAIL (sharded C ${c_bytes} B exceeds v44 ceiling ${CEIL_C_BYTES} B / 27.0 MB)" >&2
        exit 1
    fi
    if [ "$w_bytes" -gt "$CEIL_WASM_BYTES" ]; then
        echo "self-host-c: FAIL (compiler.wasm ${w_bytes} B exceeds v44 ceiling ${CEIL_WASM_BYTES} B / 5.65 MiB)" >&2
        exit 1
    fi
}

CC_OPT="${LITE_SELF_HOST_C_OPT:-${LITE_SEED_CC_OPT:--O2}}"
case "$CC_OPT" in
    O2|-O2) CC_OPT="-O2" ;;
    O3|-O3) CC_OPT="-O3" ;;
    O1|-O1) CC_OPT="-O1" ;;
    O0|-O0) CC_OPT="-O0" ;;
    *) echo "self-host-c: invalid CC_OPT=$CC_OPT" >&2; exit 2 ;;
esac
LITE_OPT="${LITE_SELF_HOST_LITE_OPT:--Oz}"
SPLIT_C="${LITE_SELF_HOST_SPLIT_C:-32}"
CFLAGS="-std=c11 -Wall -Wextra -Werror $CC_OPT"
if [ "$(uname -s)" = "Linux" ]; then
    CFLAGS="-std=c11 -D_DEFAULT_SOURCE -Wall -Wextra -Werror $CC_OPT"
fi

echo "self-host-c: mode=$MODE cc=$CC_BIN c_opt=$CC_OPT lite_opt=$LITE_OPT split_c=$SPLIT_C strict_seed=$STRICT_SEED"
echo "self-host-c: verified seed.ts provenance (c=$SEED_HASH, bundle=$SEED_BUNDLE_HASH, wasm=$SEED_WASM_HASH, validate=true)"

echo "self-host-c: compiling tracked bootstrap/seeds/c/*.c.seed in parallel (Gen 0)..."
compile_shards_parallel "$SEED_C_DIR" "$OUT_DIR/lite-gen0"

echo "self-host-c: Gen 0 -> Gen 1 (compiling lib/lite/compiler/root.lts, $LITE_OPT, splitC=$SPLIT_C)..."
mkdir -p "$OUT_DIR/gen1-raw" "$OUT_DIR/gen1"
"$OUT_DIR/lite-gen0" "$LITE_OPT" --emit=c -C "nativeC.splitC=$SPLIT_C" --split-c-dir "$OUT_DIR/gen1-raw" --no-cache --root "$ROOT" "$C_ROOT" -o "$OUT_DIR/gen1-raw-out.c"
finalize_sharded_gen "$OUT_DIR/gen1" "$OUT_DIR/gen1-raw" "$OUT_DIR/gen1-raw-out.c" "$OUT_DIR/generation-1.c"
compile_shards_parallel "$OUT_DIR/gen1/c" "$OUT_DIR/lite-gen1"

echo "self-host-c: Gen 1 -> Gen 2 ($LITE_OPT, splitC=$SPLIT_C)..."
mkdir -p "$OUT_DIR/gen2-raw" "$OUT_DIR/gen2"
"$OUT_DIR/lite-gen1" "$LITE_OPT" --emit=c -C "nativeC.splitC=$SPLIT_C" --split-c-dir "$OUT_DIR/gen2-raw" --no-cache --root "$ROOT" "$C_ROOT" -o "$OUT_DIR/gen2-raw-out.c"
finalize_sharded_gen "$OUT_DIR/gen2" "$OUT_DIR/gen2-raw" "$OUT_DIR/gen2-raw-out.c" "$OUT_DIR/generation-2.c"
compile_shards_parallel "$OUT_DIR/gen2/c" "$OUT_DIR/lite-gen2"

echo "self-host-c: Gen 2 -> Gen 3 ($LITE_OPT, splitC=$SPLIT_C)..."
mkdir -p "$OUT_DIR/gen3-raw" "$OUT_DIR/gen3"
"$OUT_DIR/lite-gen2" "$LITE_OPT" --emit=c -C "nativeC.splitC=$SPLIT_C" --split-c-dir "$OUT_DIR/gen3-raw" --no-cache --root "$ROOT" "$C_ROOT" -o "$OUT_DIR/gen3-raw-out.c"
finalize_sharded_gen "$OUT_DIR/gen3" "$OUT_DIR/gen3-raw" "$OUT_DIR/gen3-raw-out.c" "$OUT_DIR/generation-3.c"

H1=$(hash_file "$OUT_DIR/gen1/compiler.c")
H2=$(hash_file "$OUT_DIR/gen2/compiler.c")
H3=$(hash_file "$OUT_DIR/gen3/compiler.c")
H1_BUNDLE=$(compute_dir_bundle_hash "$OUT_DIR/gen1/c")
H2_BUNDLE=$(compute_dir_bundle_hash "$OUT_DIR/gen2/c")
H3_BUNDLE=$(compute_dir_bundle_hash "$OUT_DIR/gen3/c")
C_BYTES=$(seed_c_total_bytes "$OUT_DIR/gen3/compiler.c" "$OUT_DIR/gen3/c")
BIN_BYTES=$(wc -c < "$OUT_DIR/lite-gen2" | tr -d ' ')

echo "  seed.c:       $SEED_HASH"
echo "  seed.bundle:  $SEED_BUNDLE_HASH"
echo "  gen1.c:       $H1 (bundle=$H1_BUNDLE)"
echo "  gen2.c:       $H2 (bundle=$H2_BUNDLE)"
echo "  gen3.c:       $H3 (bundle=$H3_BUNDLE)"
echo "  c total:      $C_BYTES bytes (unity collector + c/*.c.seed)"
echo "  native bin:   $BIN_BYTES bytes"

if [ "$MODE" = "candidate" ]; then
    if [ "$H2" != "$H3" ] || [ "$H2_BUNDLE" != "$H3_BUNDLE" ]; then
        echo "self-host-c: FAIL (C11 sharded generations did not reach a fixed point: gen2 != gen3)" >&2
        exit 1
    fi
    echo "self-host-c: C11 candidate fixed point PASS (gen2 == gen3, collector + bundle)"
else
    if [ "$H1" != "$H2" ] || [ "$H2" != "$H3" ] || [ "$H1_BUNDLE" != "$H2_BUNDLE" ] || [ "$H2_BUNDLE" != "$H3_BUNDLE" ]; then
        echo "self-host-c: FAIL (C11 sharded generations did not reach a fixed point: H1/H2/H3 mismatch)" >&2
        exit 1
    fi
    if [ "$H3" != "$SEED_HASH" ] || [ "$H3_BUNDLE" != "$SEED_BUNDLE_HASH" ]; then
        echo "self-host-c: FAIL (gen3 differs from tracked bootstrap/seeds/compiler.c or c/*.c.seed bundle)" >&2
        exit 1
    fi
    echo "self-host-c: C11 3-generation sharded fixed point PASS (H1 == H2 == H3 == seed, collector + bundle)"
fi

WASM_OUT="$OUT_DIR/wasm-gen3.wasm"
if [ "$WITH_WASM" -eq 1 ]; then
    if ! command -v node >/dev/null 2>&1; then
        echo "self-host-c: FAIL (Direct-WASM 3-gen verification requires node)" >&2
        exit 1
    fi
    if [ "$MODE" = "candidate" ]; then
        echo "self-host-c: WASM candidate Gen 0 (from lite-gen2) -> wasm-gen1.wasm ($LITE_OPT)..."
        "$OUT_DIR/lite-gen2" "$LITE_OPT" --emit=wasm --no-cache --root "$ROOT" "$C_ROOT" -o "$OUT_DIR/wasm-gen1.wasm"
    else
        echo "self-host-c: WASM Gen 0 (tracked compiler.wasm) -> wasm-gen1.wasm ($LITE_OPT)..."
        run_wasm_compile "$SEED_WASM" wasm "$C_ROOT" "$OUT_DIR/wasm-gen1.wasm"
    fi
    validate_wasm_file "$OUT_DIR/wasm-gen1.wasm" "wasm-gen1.wasm"

    echo "self-host-c: WASM Gen 1 -> wasm-gen2.wasm ($LITE_OPT)..."
    run_wasm_compile "$OUT_DIR/wasm-gen1.wasm" wasm "$C_ROOT" "$OUT_DIR/wasm-gen2.wasm"
    validate_wasm_file "$OUT_DIR/wasm-gen2.wasm" "wasm-gen2.wasm"

    echo "self-host-c: WASM Gen 2 -> wasm-gen3.wasm ($LITE_OPT)..."
    run_wasm_compile "$OUT_DIR/wasm-gen2.wasm" wasm "$C_ROOT" "$OUT_DIR/wasm-gen3.wasm"
    validate_wasm_file "$OUT_DIR/wasm-gen3.wasm" "wasm-gen3.wasm"

    echo "self-host-c: WASM Gen 3 -> cross-check sharded C11 ($LITE_OPT, splitC=$SPLIT_C)..."
    mkdir -p "$OUT_DIR/wasm-cross-raw" "$OUT_DIR/wasm-cross"
    node --stack-size=8192 --max-old-space-size=2048 --experimental-strip-types \
        "$ROOT/bootstrap/compiler-wasm-host.ts" "$OUT_DIR/wasm-gen3.wasm" \
        "$LITE_OPT" --emit=c -C "nativeC.splitC=$SPLIT_C" --split-c-dir "$OUT_DIR/wasm-cross-raw" \
        --no-cache --root "$ROOT" "$C_ROOT" -o "$OUT_DIR/wasm-cross-raw-out.c"
    finalize_sharded_gen "$OUT_DIR/wasm-cross" "$OUT_DIR/wasm-cross-raw" "$OUT_DIR/wasm-cross-raw-out.c" "$OUT_DIR/wasm-cross.c"

    W1=$(hash_file "$OUT_DIR/wasm-gen1.wasm")
    W2=$(hash_file "$OUT_DIR/wasm-gen2.wasm")
    W3=$(hash_file "$OUT_DIR/wasm-gen3.wasm")
    WC=$(hash_file "$OUT_DIR/wasm-cross/compiler.c")
    WC_BUNDLE=$(compute_dir_bundle_hash "$OUT_DIR/wasm-cross/c")
    W_BYTES=$(wc -c < "$OUT_DIR/wasm-gen3.wasm" | tr -d ' ')

    echo "  seed.wasm:    $SEED_WASM_HASH"
    echo "  wasm-gen1:    $W1"
    echo "  wasm-gen2:    $W2"
    echo "  wasm-gen3:    $W3"
    echo "  wasm-cross.c: $WC (bundle=$WC_BUNDLE)"
    echo "  wasm bytes:   $W_BYTES bytes"

    if [ "$W2" != "$W3" ]; then
        echo "self-host-c: FAIL (WASM generations did not reach a fixed point: wasm-gen2 != wasm-gen3)" >&2
        exit 1
    fi
    if [ "$WC" != "$H3" ] || [ "$WC_BUNDLE" != "$H3_BUNDLE" ]; then
        echo "self-host-c: FAIL (WASM cross-bootstrap sharded C11 differs from native gen3)" >&2
        exit 1
    fi
    if [ "$MODE" != "candidate" ]; then
        if [ "$W1" != "$W2" ] || [ "$W3" != "$SEED_WASM_HASH" ]; then
            echo "self-host-c: FAIL (WASM fixed point does not match tracked bootstrap/seeds/compiler.wasm)" >&2
            exit 1
        fi
        echo "self-host-c: WASM 3-generation fixed point PASS (W1 == W2 == W3 == seed.wasm, cross-C bundle match, validate=true)"
    else
        echo "self-host-c: WASM candidate fixed point PASS (wasm-gen2 == wasm-gen3, cross-C == gen3, validate=true)"
    fi
    if [ "$CHECK_CEILINGS" -eq 1 ]; then
        check_size_ceilings_sharded "$OUT_DIR/gen3/compiler.c" "$OUT_DIR/gen3/c" "$WASM_OUT"
    fi
elif [ "$CHECK_CEILINGS" -eq 1 ]; then
    check_size_ceilings_sharded "$OUT_DIR/gen3/compiler.c" "$OUT_DIR/gen3/c" "$SEED_WASM"
fi

if [ "$VERIFY_BACKENDS" -eq 1 ]; then
    run_backend_parity "$OUT_DIR/lite-gen2"
fi

if [ "$PROMOTE_SEEDS" -eq 1 ]; then
    echo "self-host-c: atomically promoting verified sharded Gen3 seeds into bootstrap/seeds/..."
    tmp_c_dir="$ROOT/bootstrap/seeds/.c.tmp.$$"
    old_c_dir="$ROOT/bootstrap/seeds/.c.old.$$"
    tmp_c="$ROOT/bootstrap/seeds/.compiler.c.tmp.$$"
    tmp_w="$ROOT/bootstrap/seeds/.compiler.wasm.tmp.$$"
    rm -rf "$tmp_c_dir" "$old_c_dir"
    cp -R "$OUT_DIR/gen3/c" "$tmp_c_dir"
    chmod 0644 "$tmp_c_dir"/*.c.seed
    cp "$OUT_DIR/gen3/compiler.c" "$tmp_c"
    chmod 0644 "$tmp_c"
    cp "$WASM_OUT" "$tmp_w"
    chmod 0755 "$tmp_w"
    if [ -d "$SEED_C_DIR" ]; then mv "$SEED_C_DIR" "$old_c_dir"; fi
    mv "$tmp_c_dir" "$SEED_C_DIR"
    rm -rf "$old_c_dir"
    mv -f "$tmp_c" "$SEED_C"
    mv -f "$tmp_w" "$SEED_WASM"
    echo "self-host-c: promoted bootstrap/seeds/compiler.c ($H3), bootstrap/seeds/c/ (bundle=$H3_BUNDLE), and bootstrap/seeds/compiler.wasm ($W3)"
    echo "self-host-c: update bootstrap/seed.ts with the exact v44 hashes, cShards, and cBundleSha256 before re-running --verify-only."
fi

echo "self-host-c: PASS (mode=$MODE, 3-generation fixed point verified)"
