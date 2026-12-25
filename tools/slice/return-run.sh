# replay-40's runs, from projects/skyrim:  sh tools/slice/return-run.sh <dir>
# <dir>: an absolute folder outside the repository, new or empty. Run it through `heavy --light`; a
# run cut off is run again with the same command, and finished steps are kept. Replays today, drop,
# wrap and restart on the 29 traces, instrumented, and today and wrap once more uninstrumented (the
# reports must not differ), at most 3 processes, then compares. Six replay-all runs.
set -e
d=$1
case $d in /*) ;; *) echo "<dir> must be an absolute path" >&2; exit 2 ;; esac
d=$(python3 -I -B -c 'import os, sys; print(os.path.realpath(sys.argv[1]))' "$d")
root=$(cd "$(git rev-parse --show-toplevel)" && pwd -P)
p=$d; while [ "$p" != / ]; do
  if [ "$p" -ef "$root" ]; then echo "<dir> must be outside the repository" >&2; exit 2; fi
  p=$(dirname "$p")
done
TRACES=$(python3 -I -B tools/slice/return-compare.py --traces)
[ -z "$(git status --porcelain -- engine/src model tools/slice)" ] || { echo "engine/src, model or tools/slice have uncommitted changes" >&2; exit 2; }
stamp="$(git rev-parse HEAD)"
mkdir -p "$d"
if [ -f "$d/stamp" ]; then
  [ "$(cat "$d/stamp")" = "$stamp" ] || { echo "<dir> holds another commit's run" >&2; exit 2; }
else
  [ -z "$(ls -A "$d")" ] || { echo "<dir> must be empty" >&2; exit 2; }
  echo "$stamp" > "$d/stamp"
fi
for step in today drop wrap restart today-bare wrap-bare; do
  [ -f "$d/done-$step" ] && continue
  v=${step%-bare}
  rm -rf "$d/copy-$step" "$d/out-$step"
  mkdir -p "$d/copy-$step" "$d/log-$v"
  cp -R engine model "$d/copy-$step/"
  if [ $step = $v ]; then
    python3 -I -B tools/slice/return-variant.py "$d/copy-$step" $v --count
    log="$d/log-$v"
  else
    python3 -I -B tools/slice/return-variant.py "$d/copy-$step" $v
    log=
  fi
  start=$(date +%s)
  # replay-all exits non-zero when a replay fails, which stops the script here
  SELF_LOG=$log nice node engine/src/replay-all.ts "$d/out-$step" $TRACES --jobs 3 --engine "$d/copy-$step/engine" > "$d/totals-$step.txt"
  : > "$d/done-$step"
  echo "$step: $(($(date +%s) - start)) s"
done
for v in today wrap; do
  diff -r "$d/out-$v" "$d/out-$v-bare" > /dev/null || { echo "$v: the instrumentation changed a report" >&2; exit 1; }
done
python3 -I -B tools/slice/return-compare.py "$d"
