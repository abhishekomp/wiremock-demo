#!/bin/bash
# ════════════════════════════════════════════════════════════════════
#  test.sh — Run 15 calls against the product service and report
#  pass/fail results.
#
#  Shows clearly:
#    WITHOUT mock → random failures, different data each time
#    WITH mock    → 15/15 success, identical data every time
# ════════════════════════════════════════════════════════════════════

URL="http://localhost:8080/products/P001"
CALLS=15
PASS=0
FAIL=0
LAST_PRICE=""
PRICE_CHANGES=0

echo ""
echo "════════════════════════════════════════════════════"
echo "  🧪  Product Service — Integration Test"
echo "  Calling: $URL"
echo "  Calls:   $CALLS"
echo "════════════════════════════════════════════════════"
echo ""

# Wait for the service to be ready
echo "  Waiting for product-service to be ready..."
for i in $(seq 1 30); do
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 3 http://localhost:8080/products/health 2>/dev/null)
  if [ "$STATUS" = "200" ]; then
    echo "  ✅ Service is up!"
    break
  fi
  sleep 2
  if [ "$i" = "30" ]; then
    echo "  ❌ Service did not start in time. Is Docker Compose running?"
    exit 1
  fi
done

echo ""

for i in $(seq 1 $CALLS); do
  START_MS=$(($(date +%s%N) / 1000000))
  HTTP_CODE=$(curl -s -o /tmp/product_response.json -w "%{http_code}" --max-time 7 "$URL" 2>/dev/null)
  END_MS=$(($(date +%s%N) / 1000000))
  ELAPSED=$((END_MS - START_MS))

  if [ "$HTTP_CODE" = "200" ]; then
    # Extract key values using python3 (available on macOS by default)
    PRICE=$(python3 -c "import json,sys; d=json.load(open('/tmp/product_response.json')); print(d.get('price','?'))" 2>/dev/null)
    STOCK=$(python3 -c "import json,sys; d=json.load(open('/tmp/product_response.json')); print(d.get('stockCount','?'))" 2>/dev/null)
    RATING=$(python3 -c "import json,sys; d=json.load(open('/tmp/product_response.json')); print(d.get('averageRating','?'))" 2>/dev/null)

    # Track price changes to show data instability
    if [ -n "$LAST_PRICE" ] && [ "$PRICE" != "$LAST_PRICE" ]; then
      PRICE_CHANGES=$((PRICE_CHANGES + 1))
    fi
    LAST_PRICE="$PRICE"

    printf "  [%02d] ✅  HTTP 200  %4dms  |  price=\$%-6s  stock=%-5s  rating=%s\n" \
      "$i" "$ELAPSED" "$PRICE" "$STOCK" "$RATING"
    PASS=$((PASS + 1))
  else
    RAW=$(python3 -c "import json,sys; d=json.load(open('/tmp/product_response.json')); print(d.get('error','unknown error'))" 2>/dev/null || echo "connection failed / timeout")
    # Trim to first 80 chars so output stays readable
    ERROR="${RAW:0:80}"
    printf "  [%02d] ❌  HTTP %-3s  %4dms  |  %s\n" "$i" "$HTTP_CODE" "$ELAPSED" "$ERROR"
    FAIL=$((FAIL + 1))
  fi

done

echo ""
echo "════════════════════════════════════════════════════"
echo "  RESULTS"
echo "  Passed:  $PASS / $CALLS"
echo "  Failed:  $FAIL / $CALLS"
if [ "$PRICE_CHANGES" -gt "0" ]; then
  echo "  ⚠️  Price changed $PRICE_CHANGES times across calls (unstable data!)"
else
  echo "  ✅  Price was identical on every successful call (stable data)"
fi
echo "════════════════════════════════════════════════════"
echo ""

if [ "$FAIL" -gt "0" ]; then
  echo "  ☝️  This is the PROBLEM. Unreliable external APIs."
  echo "     Run with WireMock to see the difference:"
  echo ""
     docker compose -f docker-compose.without-mock.yml down
     docker compose -f docker-compose.with-mock.yml up --build -d
  echo "     ./test.sh"
  echo ""
else
  echo "  🎉  All calls passed with identical data."
  echo "     This is the SOLUTION — WireMock stubs as packaged infrastructure."
  echo ""
fi

