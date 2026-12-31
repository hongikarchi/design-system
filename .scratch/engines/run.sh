mkdir -p out
for c in "$@"; do
  n=$(echo "$c" | tr ' /:' '___')
  perl -e "alarm 420; exec @ARGV" node scripts/check/$c > "out/$n.txt" 2>&1; code=$?
  echo "== $c exit $code: $(grep -c '^FAIL' "out/$n.txt") FAIL, last: $(tail -1 "out/$n.txt" | cut -c1-160)"
done | tee "out/_summary-$SHARE.txt"
exit 0
