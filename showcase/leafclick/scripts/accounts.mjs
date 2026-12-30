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
    throw new Error('Use an interactive terminal or pipe a single line to --password-stdin.');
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
    if (done) throw new Error('Canceled.');
    return value;
  }
  try {
    const first = await prompt('New password (12–256 characters) › ');
    if (first !== await prompt('Confirm new password › ')) throw new Error('Passwords do not match.');
    return first;
  } finally {
    rl.close();
  }
}

async function pipedPassword() {
  if (process.stdin.isTTY) throw new Error('Use --password-stdin only with piped or redirected input.');
  let input = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) {
    input += chunk;
    if (input.length > 514) throw new Error('Password is too long.');
  }
  return input.replace(/\r?\n$/, '');
}

async function main(args) {
  const [action, name, option] = args;
  if (args.length === 1 && action === 'list') {
    const rows = await listAccounts();
    if (!rows.length) console.log('No accounts yet.');
    for (const row of rows) console.log(row.username + '\t' + (row.enabled ? 'enabled' : 'disabled'));
    return;
  }
  const needsPassword = action === 'add' || action === 'passwd';
  if ((!needsPassword && action !== 'disable' && action !== 'enable')
      || !(args.length === 2 || (args.length === 3 && needsPassword && option === '--password-stdin'))) {
    throw new Error(usage);
  }
  const username = normalizeUsername(name);
  if (!username) throw new Error('Enter an email address or a username of 1–32 characters. Start with a letter or number. You can also use periods, underscores and hyphens.');
  let password;
  if (needsPassword) password = await (option ? pipedPassword() : hiddenPassword());
  await changeAccount(action, username, password);
  const message = { add: 'Created account', passwd: 'Changed password for', disable: 'Disabled account', enable: 'Enabled account' };
  console.log(message[action], username);
}

main(process.argv.slice(2)).catch(error => {
  console.error(error.code ? 'Could not access account data (' + error.code + ').' : error.message);
  process.exitCode = 1;
});
