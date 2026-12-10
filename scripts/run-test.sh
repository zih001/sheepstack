#!/usr/bin/env bash
# Runs one sheepstack test file by its extension, for CI and its fail-to-pass step.
# Python runs under uv, which installs a script's inline dependencies.
case "$1" in
  *.js) node "$1" ;;
  *.sh) bash "$1" ;;
  *.py) uv run --quiet "$1" ;;
  *) echo "run-test: no runner for $1" >&2; exit 2 ;;
esac
