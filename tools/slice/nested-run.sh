# replay-35's runs, from projects/skyrim:  sh tools/slice/nested-run.sh <dir>
# <dir>: a new, empty, absolute folder outside the repository. Run it through `heavy --light`.
# Replays today and the change, then each again instrumented (its reports must not differ), at most
# 4 processes, then compares. Four replay-all runs.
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
TODAY=2eb2088
CHANGE=b809cad
git diff --quiet $CHANGE -- engine/src model || { echo "engine/src or model differ from $CHANGE" >&2; exit 2; }
[ -z "$(git ls-files --others -- engine/src model)" ] || { echo "untracked files in engine/src or model" >&2; exit 2; }
for v in today change; do
  for c in "" -count; do
    mkdir -p "$d/$v$c" "$d/log-$v"
    cp -R engine model "$d/$v$c/"
    # the counted today is the change's source with the refusal left out, so its reports test that
    # nothing but the clause differs
    if [ $v = today ] && [ -z "$c" ]; then from=$TODAY; else from=$CHANGE; fi
    git show $from:projects/skyrim/engine/src/graph.ts > "$d/$v$c/engine/src/graph.ts"
    if [ -n "$c" ]; then python3 -I tools/slice/nested-variant.py "$d/$v$c" $v; fi
    start=$(date +%s)
    # replay-all exits non-zero when a replay fails, which stops the script here
    NESTED_LOG="$d/log-$v" nice node engine/src/replay-all.ts "$d/out-$v$c" --engine "$d/$v$c/engine" > "$d/totals-$v$c.txt"
    echo "$v$c: $(($(date +%s) - start)) s"
  done
  diff -r "$d/out-$v" "$d/out-$v-count" > /dev/null || { echo "$v: the count changed a report" >&2; exit 1; }
done
python3 -I tools/slice/nested-compare.py "$d"
