#!/bin/sh
# Foreground only. Ctrl+C stops the local editor.
set -eu
cd "$(dirname "$0")"
if [ ! -x .venv/bin/python ] || [ ! -f node_modules/three/build/three.module.js ]; then
    echo "請先依 README.md 安裝本機相依套件。" >&2
    exit 1
fi
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
if [ "$(hostname)" = Ubuntu-RTX4090 ] || [ -x "$HOME/.local/bin/playbook-heavy" ]; then
    "$HOME/.local/bin/playbook-heavy" status
    exec "$HOME/.local/bin/playbook-heavy" run browser -- .venv/bin/python -m studio serve "$@"
fi
exec .venv/bin/python -m studio serve "$@"
