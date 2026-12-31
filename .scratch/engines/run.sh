mkdir -p out
for c in "$@"; do
  n=$(echo "$c" | tr ' /:' '___')
  timeout -k 5 420 node scripts/check/$c > "out/$n.txt" 2>&1; code=$?
  echo "== $c exit $code: $(grep -c '^FAIL' "out/$n.txt") FAIL, last: $(tail -1 "out/$n.txt" | cut -c1-160)"
done | tee "out/_summary-$SHARE.txt"
exit 0
