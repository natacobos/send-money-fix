#!/bin/sh
# Runs the demo. Run from the repository folder: sh run.sh
cd "$(dirname "$0")" || exit 1
node demo/demo.js
