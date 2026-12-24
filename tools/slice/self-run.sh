# replay-34's runs, from projects/skyrim:  sh tools/slice/self-run.sh <dir>
# <dir>: a new, empty, absolute folder outside the repository. Run it through `heavy --light`.
# Replays today, all and inputs, then each again instrumented (its reports must not differ), at most
# 4 processes, then compares. About six replay-all runs.
set -e
d=$1
case $d in /*) ;; *) echo "<dir> must be an absolute path" >&2; exit 2 ;; esac
d=$(python3 -I -c 'import os, sys; print(os.path.realpath(sys.argv[1]))' "$d")
root=$(cd "$(git rev-parse --show-toplevel)" && pwd -P)
p=$d; while [ "$p" != / ]; do
  if [ "$p" -ef "$root" ]; then echo "<dir> must be outside the repository" >&2; exit 2; fi
  p=$(dirname "$p")
done
mkdir -p "$d"
if [ -n "$(ls -A "$d")" ]; then echo "<dir> must be empty" >&2; exit 2; fi
TODAY=8670e9b
CHANGE=3ed1ed1
git diff --quiet $CHANGE -- engine/src model || { echo "engine/src or model differ from $CHANGE" >&2; exit 2; }
[ -z "$(git ls-files --others -- engine/src model)" ] || { echo "untracked files in engine/src or model" >&2; exit 2; }
for v in today all inputs; do
  for c in "" -count; do
    mkdir -p "$d/$v$c" "$d/log-$v"
    cp -R engine model "$d/$v$c/"
    if [ $v = today ]; then from=$TODAY; else from=$CHANGE; fi
    git show $from:projects/skyrim/engine/src/graph.ts > "$d/$v$c/engine/src/graph.ts"
    python3 -I tools/slice/self-variant.py "$d/$v$c" $v ${c:+--count}
    start=$(date +%s)
    # replay-all exits non-zero when a replay fails, which stops the script here
    SELF_LOG="$d/log-$v" nice node engine/src/replay-all.ts "$d/out-$v$c" --engine "$d/$v$c/engine" > "$d/totals-$v$c.txt"
    echo "$v$c: $(($(date +%s) - start)) s"
  done
  diff -r "$d/out-$v" "$d/out-$v-count" > /dev/null || { echo "$v: the count changed a report" >&2; exit 1; }
done
python3 -I tools/slice/self-compare.py "$d"
