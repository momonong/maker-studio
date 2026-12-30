#!/usr/bin/python3 -I
"""Run from a private HP terminal. Requires only the Linux Python standard library."""
import getpass
import os
from pwd import getpwuid
from pathlib import Path
import resource
import socket
import sys
import warnings

SOCKET = Path('/run/maker-studio-enroll/enroll.sock')


def main():
    if not all(s.isatty() for s in (sys.stdin, sys.stdout, sys.stderr)):
        raise SystemExit('請在私人互動終端執行。')
    if not SOCKET.is_socket():
        raise SystemExit('首次設定未開放。帳號可能已設定，或服務尚未啟動。')
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
    warnings.simplefilter('error', getpass.GetPassWarning)
    try:
        default = getpwuid(os.getuid()).pw_name
        name = input(f'Maker Studio 帳號 [{default}]（限英數與 _ @ . + -，最多 64 字）▶ ') or default
        secret = getpass.getpass('輸入新密碼（至少 15 字，限 512 UTF-8 位元組）▶ ')
        if secret != getpass.getpass('再次輸入新密碼 ▶ '):
            raise SystemExit('密碼不一致，設定已取消。')
        login = (name + ':' + secret).encode('utf-8')
        if ':' in name or len(login) > 577:
            raise SystemExit('帳號或密碼格式不符，設定已取消。')
        with socket.socket(socket.AF_UNIX, socket.SOCK_SEQPACKET) as conn:
            conn.settimeout(15)
            conn.connect(str(SOCKET))
            reply = conn.recv(32)
            if reply == b'READY':
                conn.sendall(login)
                reply = conn.recv(32)
    except (getpass.GetPassWarning, EOFError, KeyboardInterrupt, UnicodeError):
        raise SystemExit('無法安全取得輸入，設定已取消。') from None
    except OSError:
        reply = b''
    if reply != b'OK':
        raise SystemExit({
            b'INVALID': '帳號或密碼格式不符，請使用可列印字元，密碼不能全為空白。',
            b'REUSED': '請選擇與原始密碼不同的新密碼。',
            b'CLOSED': '帳號已設定，無法覆寫。',
            b'DENIED': '目前的 HP 使用者無設定權限。',
        }.get(reply, '無法確認設定結果。請先在新的私人瀏覽視窗試用新帳密。'))
    print('設定完成，原始密碼已停用。請用新的私人瀏覽視窗登入 Maker Studio。')


if __name__ == '__main__':
    main()
