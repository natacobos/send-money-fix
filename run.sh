#!/bin/sh
# Run from the repository folder:
#   sh run.sh         runs the demo
#   sh run.sh test    runs all the tests (every *.test.js file)
cd "$(dirname "$0")" || exit 1

case "${1:-demo}" in
  demo) node demo/demo.js ;;
  test) node --test ;;
  *)
    echo "Unknown command: $1" >&2
    echo "Usage: sh run.sh [demo|test]" >&2
    exit 2
    ;;
esac
