#!/bin/sh
# Linux. Restrict all workers (including native libraries) to one allowed CPU.
set -eu
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
cpu=$(python3 -c 'import os; print(min(os.sched_getaffinity(0)))')
exec taskset -c "$cpu" .venv/bin/python -m bench.run "$@"
