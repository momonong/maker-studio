"""Line-delimited JSON over stdin/stdout. No network or user-specified paths."""
import argparse
import json
import sys

from . import CONTRACT, execute


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--preview', action='store_true')
    args = parser.parse_args()
    source = sys.stdin.buffer
    limit = CONTRACT['maxBytes']
    while line := source.readline(limit + 3):
        try:
            if len(line.rstrip(b'\r\n')) > limit or len(line) > limit + 2:
                while line and not line.endswith(b'\n'):
                    line = source.readline(limit)
                raise ValueError('指令須在 64 KiB 內')
            result = execute(json.loads(line.decode('utf8')), preview=args.preview)
        except (ValueError, TypeError, RecursionError, OverflowError) as exc:
            result = {'error': str(exc)}
        except Exception:
            result = {'error': '幾何運算失敗，請檢查尺寸與交集'}
        print(json.dumps(result, allow_nan=False, separators=(',',':')), flush=True)


if __name__ == '__main__':
    main()
