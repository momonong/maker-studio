#!/usr/bin/env node
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { changeAccount, listAccounts, normalizeUsername } from '../server/accounts.mjs';

const usage = [
  './maker account add <username> [--password-stdin]',
  './maker account passwd <username> [--password-stdin]',
  './maker account disable <username>',
  './maker account enable <username>',
  './maker account list',
].join('\n');

async function hiddenPassword() {
  if (!process.stdin.isTTY || !process.stderr.isTTY) {
    throw new Error('請使用互動式終端機，或以 --password-stdin 透過管線提供一行密碼。');
  }
  // Keep readline in raw mode while silently discarding its echo and redraws.
  const sink = new Writable({ write(_chunk, _encoding, next) { next(); } });
  const rl = createInterface({ input: process.stdin, output: sink, terminal: true, historySize: 0 });
  rl.on('SIGINT', () => rl.close());
  const lines = rl[Symbol.asyncIterator]();
  async function prompt(message) {
    process.stderr.write(message);
    const { value, done } = await lines.next();
    process.stderr.write('\n');
    if (done) throw new Error('已取消。');
    return value;
  }
  try {
    const first = await prompt('請輸入新密碼（12–256 字元） › ');
    if (first !== await prompt('請再輸入一次 › ')) throw new Error('兩次密碼不同。');
    return first;
  } finally {
    rl.close();
  }
}

async function pipedPassword() {
  if (process.stdin.isTTY) throw new Error('--password-stdin 僅接受管線或重新導向輸入。');
  let input = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) {
    input += chunk;
    if (input.length > 514) throw new Error('密碼太長。');
  }
  return input.replace(/\r?\n$/, '');
}

async function main(args) {
  const [action, name, option] = args;
  if (args.length === 1 && action === 'list') {
    const rows = await listAccounts();
    if (!rows.length) console.log('尚無帳號。');
    for (const row of rows) console.log(row.username + '\t' + (row.enabled ? 'enabled' : 'disabled'));
    return;
  }
  const needsPassword = action === 'add' || action === 'passwd';
  if ((!needsPassword && action !== 'disable' && action !== 'enable')
      || !(args.length === 2 || (args.length === 3 && needsPassword && option === '--password-stdin'))) {
    throw new Error(usage);
  }
  const username = normalizeUsername(name);
  if (!username) throw new Error('請輸入一般電子郵件，或 1–32 字元的帳號（英數開頭，可含 . _ -）。');
  let password;
  if (needsPassword) password = await (option ? pipedPassword() : hiddenPassword());
  await changeAccount(action, username, password);
  console.log('已完成 ' + action + ' ' + username);
}

main(process.argv.slice(2)).catch(error => {
  console.error(error.code ? '帳號資料存取失敗（' + error.code + '）。' : error.message);
  process.exitCode = 1;
});
