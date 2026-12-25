# replay-38's run, from projects/skyrim:  sh tools/slice/heldout4-run.sh <dir> fitted|<id>,<id>,...
# <dir>: a new or empty absolute folder outside the repository, the same for every turn of one run. Run it through
# `heavy --light`. A turn the lane cuts off is run again with the same arguments: traces already scored
# are kept. A trace whose scoring fails is marked and not tried again. The report is written only once
# every trace is scored or marked, to <dir>/report.txt.
set -e
d=$1
what=$2
case $d in /*) ;; *) echo "<dir> must be an absolute path" >&2; exit 2 ;; esac
d=$(python3 -I -c 'import os, sys; print(os.path.realpath(sys.argv[1]))' "$d")
root=$(cd "$(git rev-parse --show-toplevel)" && pwd -P)
p=$d; while [ "$p" != / ]; do
  if [ "$p" -ef "$root" ]; then echo "<dir> must be outside the repository" >&2; exit 2; fi
  p=$(dirname "$p")
done
[ -z "$(git status --porcelain --untracked-files=all -- engine model tools)" ] || { echo "engine, model or tools differ from HEAD" >&2; exit 2; }
if [ "$what" = fitted ]; then
  ids=$(node --input-type=module -e 'const { FITTED } = await import(`${process.cwd()}/tools/slice/heldout.ts`); console.log(FITTED.join(","))')
else
  node tools/slice/heldout.ts check "$what"
  ids=$what
fi
# the files' full names, printed and kept before any is opened; a bad id stops here, nothing made
names=$(node tools/slice/heldout.ts list "$ids")
# one folder, one run: the same commit, list and trace folder
stamp="$(git rev-parse HEAD) $ids ${HELDOUT_TRACES:-default}"
if [ -f "$d/stamp" ]; then [ "$(cat "$d/stamp")" = "$stamp" ] || { echo "<dir> belongs to another run" >&2; exit 2; }
else
  if [ -d "$d" ] && [ -n "$(ls -A "$d")" ]; then echo "<dir> is not empty and holds no run" >&2; exit 2; fi
  mkdir -p "$d"
  echo "$stamp" > "$d/stamp"
fi
mkdir -p "$d/json"
echo "$names" > "$d/names.txt"
cat "$d/names.txt"
todo=""
for id in $(echo "$ids" | tr , ' '); do
  [ -f "$d/json/$id.json" ] || [ -f "$d/json/$id.failed" ] || todo="$todo $id"
done
if [ -n "$todo" ]; then
  printf '%s\n' $todo | HELD="$d/json" lockf -k "$HOME/.skyrim-replay.lock" nice -n 10 xargs -P 3 -I{} sh -c \
    'node tools/slice/heldout.ts score {} "$HELD/{}.json" > "$HELD/{}.log" 2>&1; rc=$?; case $rc in 0 | 129 | 130 | 137 | 143) ;; 134) echo "{}: out of memory (exit 134), not marked: run again" ;; *) : > "$HELD/{}.failed" ;; esac'
fi
for id in $(echo "$ids" | tr , ' '); do
  [ -f "$d/json/$id.json" ] || [ -f "$d/json/$id.failed" ] || { echo "not all traces are scored yet: run the same command again"; exit 3; }
done
if [ "$what" = fitted ]; then
  groups=fitted
else
  groups="held=$ids"
  for id in $(echo "$ids" | tr , ' '); do groups="$groups $id=$id"; done
fi
node tools/slice/heldout.ts report $groups -- "$d/json" > "$d/report.txt.part"
mv "$d/report.txt.part" "$d/report.txt"
echo "report: $(wc -l < "$d/report.txt") lines; traces failed: $(ls "$d/json"/*.failed 2>/dev/null | wc -l)"
# before the report is copied anywhere: no decimal may be in it but SpeedDamped's largest difference
bad=$(grep -v '^SpeedDamped frames' "$d/report.txt" | grep -c -E '[0-9]\.[0-9]|[0-9]e-[0-9]' || :)
echo "decimal numbers outside the SpeedDamped lines: $bad"
