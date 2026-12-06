#!/bin/sh
# Compiles every .asy file the tests wrote to test/out with a real Asymptote, if one is installed.
# A file that fails to compile is a bug in the code writer.
cd "$(dirname "$0")/out" || exit 1
command -v asy >/dev/null || { echo "asy is not installed; skipping"; exit 0; }
fail=0
for f in *.asy; do
  [ -e "$f" ] || continue
  if asy -f pdf -noV "$f" >"$f.log" 2>&1 && [ -s "${f%.asy}.pdf" ]; then echo "ok    $f"; else echo "FAIL  $f"; tail -3 "$f.log"; fail=1; fi
done
exit $fail
