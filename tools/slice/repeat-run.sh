# replay-37's runs, from projects/skyrim:  sh tools/slice/repeat-run.sh <dir>
# <dir>: a new, empty, absolute folder outside the repository. Run it through `heavy --light`.
# Replays today, every and notify, then each again instrumented (its reports must not differ), at
# most 4 processes, then compares. Six replay-all runs.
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
TODAY=b67bc71
CHANGE=1101f32
git diff --quiet $CHANGE -- engine/src model || { echo "engine/src or model differ from $CHANGE" >&2; exit 2; }
[ -z "$(git ls-files --others -- engine/src model)" ] || { echo "untracked files in engine/src or model" >&2; exit 2; }
for v in today every notify; do
  for c in "" -count; do
    mkdir -p "$d/$v$c" "$d/log-$v"
    cp -R engine model "$d/$v$c/"
    # plain today and every run the committed sources as they are; the rest is the change's source,
    # edited by script, so today's counted reports test that nothing but the repeats differs
    if [ $v = today ] && [ -z "$c" ]; then from=$TODAY; else from=$CHANGE; fi
    git show $from:projects/skyrim/engine/src/graph.ts > "$d/$v$c/engine/src/graph.ts"
    if [ -n "$c" ]; then python3 -I tools/slice/repeat-variant.py "$d/$v$c" $v --count
    elif [ $v = notify ]; then python3 -I tools/slice/repeat-variant.py "$d/$v$c" $v; fi
    start=$(date +%s)
    # replay-all exits non-zero when a replay fails, which stops the script here
    REPEAT_LOG="$d/log-$v" nice node engine/src/replay-all.ts "$d/out-$v$c" --engine "$d/$v$c/engine" > "$d/totals-$v$c.txt"
    echo "$v$c: $(($(date +%s) - start)) s"
  done
  diff -r "$d/out-$v" "$d/out-$v-count" > /dev/null || { echo "$v: the count changed a report" >&2; exit 1; }
done
python3 -I tools/slice/repeat-compare.py "$d"
