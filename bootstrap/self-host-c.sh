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
SEED_WASM="$ROOT/bootstrap/seeds/compiler.wasm"
SEED_TS="$ROOT/bootstrap/seed.ts"
C_ROOT="$ROOT/lib/lite/compiler/root.lts"

if [ ! -f "$SEED_TS" ]; then
    echo "self-host-c: missing seed manifest: $SEED_TS" >&2
    exit 1
fi
if [ ! -f "$SEED_C" ]; then
    echo "self-host-c: missing tracked bootstrap source: $SEED_C" >&2
    exit 1
fi
if [ ! -f "$SEED_WASM" ]; then
    echo "self-host-c: missing tracked bootstrap WASM seed: $SEED_WASM" >&2
    exit 1
fi

SEED_HASH=$(hash_file "$SEED_C")
SEED_WASM_HASH=$(hash_file "$SEED_WASM")
RECORDED_C_HASH=$(read_seed_field "cArtifactSha256" "$SEED_TS")
RECORDED_WASM_HASH=$(read_seed_field "wasmArtifactSha256" "$SEED_TS")

if [ -z "$RECORDED_C_HASH" ]; then
    echo "self-host-c: missing cArtifactSha256 in $SEED_TS" >&2
    exit 1
fi
if [ -z "$RECORDED_WASM_HASH" ]; then
    echo "self-host-c: missing wasmArtifactSha256 in $SEED_TS" >&2
    exit 1
fi
if [ "$SEED_HASH" != "$RECORDED_C_HASH" ]; then
    echo "self-host-c: bootstrap/seeds/compiler.c hash mismatch against seed.ts" >&2
    echo "  file:     $SEED_HASH" >&2
    echo "  seed.ts:  $RECORDED_C_HASH" >&2
    exit 1
fi
if [ "$SEED_WASM_HASH" != "$RECORDED_WASM_HASH" ]; then
    echo "self-host-c: bootstrap/seeds/compiler.wasm hash mismatch against seed.ts" >&2
    echo "  file:     $SEED_WASM_HASH" >&2
    echo "  seed.ts:  $RECORDED_WASM_HASH" >&2
    exit 1
fi

validate_wasm_file "$SEED_WASM" "tracked bootstrap/seeds/compiler.wasm"

CC_OPT="${LITE_SELF_HOST_C_OPT:--O1}"
LITE_OPT="${LITE_SELF_HOST_LITE_OPT:--Oz}"
CFLAGS="-std=c11 -Wall -Wextra -Werror $CC_OPT"
if [ "$(uname -s)" = "Linux" ]; then
    CFLAGS="-std=c11 -D_DEFAULT_SOURCE -Wall -Wextra -Werror $CC_OPT"
fi

echo "self-host-c: mode=$MODE cc=$CC_BIN c_opt=$CC_OPT lite_opt=$LITE_OPT strict_seed=$STRICT_SEED"
echo "self-host-c: verified seed.ts provenance (c=$SEED_HASH, wasm=$SEED_WASM_HASH, validate=true)"

echo "self-host-c: compiling tracked bootstrap/seeds/compiler.c (Gen 0)..."
"$CC_BIN" $CFLAGS "$SEED_C" -o "$OUT_DIR/lite-gen0"

echo "self-host-c: Gen 0 -> Gen 1 (compiling lib/lite/compiler/root.lts, $LITE_OPT)..."
"$OUT_DIR/lite-gen0" "$LITE_OPT" --emit=c --no-cache --root "$ROOT" "$C_ROOT" -o "$OUT_DIR/generation-1.c"
"$CC_BIN" $CFLAGS "$OUT_DIR/generation-1.c" -o "$OUT_DIR/lite-gen1"

echo "self-host-c: Gen 1 -> Gen 2 ($LITE_OPT)..."
"$OUT_DIR/lite-gen1" "$LITE_OPT" --emit=c --no-cache --root "$ROOT" "$C_ROOT" -o "$OUT_DIR/generation-2.c"
"$CC_BIN" $CFLAGS "$OUT_DIR/generation-2.c" -o "$OUT_DIR/lite-gen2"

echo "self-host-c: Gen 2 -> Gen 3 ($LITE_OPT)..."
"$OUT_DIR/lite-gen2" "$LITE_OPT" --emit=c --no-cache --root "$ROOT" "$C_ROOT" -o "$OUT_DIR/generation-3.c"

H1=$(hash_file "$OUT_DIR/generation-1.c")
H2=$(hash_file "$OUT_DIR/generation-2.c")
H3=$(hash_file "$OUT_DIR/generation-3.c")
C_BYTES=$(wc -c < "$OUT_DIR/generation-3.c" | tr -d ' ')
BIN_BYTES=$(wc -c < "$OUT_DIR/lite-gen2" | tr -d ' ')

echo "  seed.c:       $SEED_HASH"
echo "  generation-1: $H1"
echo "  generation-2: $H2"
echo "  generation-3: $H3"
echo "  c source:     $C_BYTES bytes"
echo "  native bin:   $BIN_BYTES bytes"

if [ "$MODE" = "candidate" ]; then
    if [ "$H2" != "$H3" ]; then
        echo "self-host-c: FAIL (C11 generations did not reach a fixed point: generation-2 != generation-3)" >&2
        exit 1
    fi
    echo "self-host-c: C11 candidate fixed point PASS (generation-2 == generation-3)"
else
    if [ "$H1" != "$H2" ] || [ "$H2" != "$H3" ]; then
        echo "self-host-c: FAIL (C11 generations did not reach a fixed point: H1/H2/H3 mismatch)" >&2
        exit 1
    fi
    if [ "$H3" != "$SEED_HASH" ]; then
        echo "self-host-c: FAIL (generation-3.c differs from tracked bootstrap/seeds/compiler.c)" >&2
        exit 1
    fi
    echo "self-host-c: C11 3-generation fixed point PASS (H1 == H2 == H3 == seed.c)"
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

    echo "self-host-c: WASM Gen 3 -> cross-check C11 ($LITE_OPT)..."
    run_wasm_compile "$OUT_DIR/wasm-gen3.wasm" c "$C_ROOT" "$OUT_DIR/wasm-cross.c"

    W1=$(hash_file "$OUT_DIR/wasm-gen1.wasm")
    W2=$(hash_file "$OUT_DIR/wasm-gen2.wasm")
    W3=$(hash_file "$OUT_DIR/wasm-gen3.wasm")
    WC=$(hash_file "$OUT_DIR/wasm-cross.c")
    W_BYTES=$(wc -c < "$OUT_DIR/wasm-gen3.wasm" | tr -d ' ')

    echo "  seed.wasm:    $SEED_WASM_HASH"
    echo "  wasm-gen1:    $W1"
    echo "  wasm-gen2:    $W2"
    echo "  wasm-gen3:    $W3"
    echo "  wasm-cross.c: $WC"
    echo "  wasm bytes:   $W_BYTES bytes"

    if [ "$W2" != "$W3" ]; then
        echo "self-host-c: FAIL (WASM generations did not reach a fixed point: wasm-gen2 != wasm-gen3)" >&2
        exit 1
    fi
    if [ "$WC" != "$H3" ]; then
        echo "self-host-c: FAIL (WASM cross-bootstrap C11 differs from native generation-3.c)" >&2
        exit 1
    fi
    if [ "$MODE" != "candidate" ]; then
        if [ "$W1" != "$W2" ] || [ "$W3" != "$SEED_WASM_HASH" ]; then
            echo "self-host-c: FAIL (WASM fixed point does not match tracked bootstrap/seeds/compiler.wasm)" >&2
            exit 1
        fi
        echo "self-host-c: WASM 3-generation fixed point PASS (W1 == W2 == W3 == seed.wasm, validate=true)"
    else
        echo "self-host-c: WASM candidate fixed point PASS (wasm-gen2 == wasm-gen3, cross-C == gen3.c, validate=true)"
    fi
    if [ "$CHECK_CEILINGS" -eq 1 ]; then
        check_size_ceilings "$OUT_DIR/generation-3.c" "$WASM_OUT"
    fi
elif [ "$CHECK_CEILINGS" -eq 1 ]; then
    check_size_ceilings "$OUT_DIR/generation-3.c" "$SEED_WASM"
fi

if [ "$VERIFY_BACKENDS" -eq 1 ]; then
    run_backend_parity "$OUT_DIR/lite-gen2"
fi

if [ "$PROMOTE_SEEDS" -eq 1 ]; then
    echo "self-host-c: atomically promoting verified Gen3 seeds into bootstrap/seeds/..."
    tmp_c="$ROOT/bootstrap/seeds/.compiler.c.tmp.$$"
    tmp_w="$ROOT/bootstrap/seeds/.compiler.wasm.tmp.$$"
    cp "$OUT_DIR/generation-3.c" "$tmp_c"
    chmod 0644 "$tmp_c"
    cp "$WASM_OUT" "$tmp_w"
    chmod 0755 "$tmp_w"
    mv -f "$tmp_c" "$SEED_C"
    mv -f "$tmp_w" "$SEED_WASM"
    echo "self-host-c: promoted bootstrap/seeds/compiler.c ($H3) and bootstrap/seeds/compiler.wasm ($W3)"
    echo "self-host-c: update bootstrap/seed.ts with the exact v44 hashes and metrics before re-running --verify-only."
fi

echo "self-host-c: PASS (mode=$MODE, 3-generation fixed point verified)"
