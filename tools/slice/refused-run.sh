# replay-30's runs, one step at a time, from projects/skyrim:
#   sh tools/slice/refused-run.sh <dir> <step> [sha-prefix ...]
# <dir> is an absolute path outside the repository, the same for every step. Steps, in order:
#   before  the unchanged engine
#   probe   run 1: the logging patch; its reports must not differ from before's
#   flag | inputs | blend   runs 2 to 4
# Run each step through `heavy` (AGENTS.md); a step is one replay-all, at most 4 processes. A step too
# long for one job is split by sha prefixes; it is compared and scored once all traces have reports.
set -e
d=$1
step=$2
shift 2
case $step in before | probe | flag | inputs | blend) ;; *) echo "unknown step $step" >&2; exit 2 ;; esac
case $d in /*) ;; *) echo "<dir> must be an absolute path" >&2; exit 2 ;; esac
# resolved before anything is made
d=$(python3 -I -c 'import os, sys; print(os.path.realpath(sys.argv[1]))' "$d")
root=$(cd "$(git rev-parse --show-toplevel)" && pwd -P)
case $d/ in "$root"/* | //) echo "<dir> must be outside the repository" >&2; exit 2 ;; esac
p=$d; while [ "$p" != / ]; do
  if [ "$p" -ef "$root" ]; then echo "<dir> must be outside the repository" >&2; exit 2; fi
  p=$(dirname "$p")
done
mkdir -p "$d"
# reports made from other sources or patches are stale: a step starts over when they changed
stamp=$(cat engine/src/*.ts model/src/*.ts model/src/generated/*.ts tools/slice/refused-*.patch | shasum -a 256)
if [ "$step" != before ] && [ "$(cat "$d/out-before.stamp" 2>/dev/null)" != "$stamp" ]; then
  echo "run before again: the sources or patches changed, or it has not run" >&2
  exit 2
fi
# two reports per trace; a failed replay leaves one without its summary line
all=$(($(ls "$HOME"/skyrim-data-extracted/clean/*.jsonl | wc -l) * 2))
reports() { grep -l "^summary: " "$d/out-$1"/*.txt 2>/dev/null | wc -l; }
if [ "$step" = probe ] && [ "$(reports before)" -lt "$all" ]; then
  echo "before has not finished: $(($(reports before))) of $((all)) reports" >&2
  exit 2
fi
if [ "$(cat "$d/out-$step.stamp" 2>/dev/null)" != "$stamp" ]; then
  rm -rf "$d/out-$step" "$d/log-$step"
  echo "$stamp" > "$d/out-$step.stamp"
fi
# and the reports this call is about to make must not be left from an earlier one
if [ $# -eq 0 ]; then
  rm -rf "$d/out-$step" "$d/log-$step"
else
  for p in "$@"; do rm -f "$d/out-$step/$p"*.txt "$d/log-$step/$p"*.jsonl; done
fi
rm -rf "$d/$step"
if [ "$step" != before ]; then
  mkdir -p "$d/$step" "$d/log-$step"
  cp -R engine model "$d/$step/"
  if [ "$step" = blend ]; then patch -d "$d/$step" -p1 -s < tools/slice/refused-probe.patch; fi
  patch -d "$d/$step" -p1 -s < "tools/slice/refused-$step.patch"
fi
start=$(date +%s)
case $step in
  before) nice node engine/src/replay-all.ts "$d/out-before" "$@" ;;
  # only probe and blend write a log; the others ignore the variable
  *) REFUSED_LOG="$d/log-$step" nice node engine/src/replay-all.ts "$d/out-$step" "$@" --engine "$d/$step/engine" --compare "$d/out-before" ;;
esac
echo "$step: $(($(date +%s) - start)) s"
have=$(reports "$step")
if [ "$have" -lt "$all" ]; then
  echo "$step: $((have)) of $((all)) reports; run the other prefixes before comparing"
  exit 0
fi
case $step in
  probe)
    diff -r "$d/out-before" "$d/out-probe" || { echo "probe changed the reports" >&2; exit 1; }
    echo "probe: reports identical to before"
    python3 -I tools/slice/refused-score.py "$d/log-probe" ;;
  blend) python3 -I tools/slice/refused-score.py "$d/log-blend" ;;
esac
