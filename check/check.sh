#!/bin/sh
# Checks the three fixes. Do not edit this folder. Run from the repository folder: sh check/check.sh
cd "$(dirname "$0")/.." || exit 1
if ! node --check sendMoney.js; then
  echo "sendMoney.js has a syntax error (above)."
  exit 1
fi
working=0
for n in 1 2 3; do
  case $n in
    1) label="1. A new payment shows on the page (new state, newest first)" ;;
    2) label="2. Total balance adds every account" ;;
    3) label="3. An async route error gets an answer (reaches next)" ;;
  esac
  result=$(node check/check.js $n 2>/dev/null)
  if [ "$result" = "pass" ]; then
    working=$((working + 1))
    echo "pass  $label"
  else
    echo "-     $label"
  fi
done
echo "Fixes working: $working/3"
echo "Check file $(cat check/check.sh check/check.js | cksum | cut -d' ' -f1)"
