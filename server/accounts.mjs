import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { lstat, mkdir, open, readFile, rename, unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
const dir = resolve(root, process.env.MAKER_DATA_DIR || '.maker-data');
const file = join(dir, 'accounts.json');
const derive = promisify(scrypt);
const token = () => randomBytes(16).toString('hex');

// Format 1 stores 16-byte salts and 32-byte scrypt hashes as hex.
function passwordKey(password, salt) {
  return derive(password, Buffer.from(salt, 'hex'), 32,
    { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
}

export function normalizeUsername(name) {
  if (typeof name !== 'string') return null;
  const value = name.trim();
  if (!value || value.length > 254 || /[^!-~]/.test(value)) return null;
  const id = value.toLowerCase();
  if (/^[a-z0-9][a-z0-9._-]{0,31}$/.test(id)) return id;
  const [local, domain, ...extra] = id.split('@');
  if (!domain || extra.length || local.length > 64 || !/^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*$/.test(local)) return null;
  const labels = domain.split('.');
  if (labels.length < 2 || !labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return null;
  return id;
}

export function validPassword(value) {
  if (typeof value !== 'string' || value.length > 512 || /[\r\n\0]/.test(value)) return false;
  const length = [...value].length;
  return length >= 12 && length <= 256;
}

async function load() {
  let data;
  try {
    data = JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw new Error('Could not read the account data. Check the file format and permissions.');
  }
  const names = new Set();
  if (data?.format !== 1 || !Array.isArray(data.accounts)) throw new Error('Unsupported account data format.');
  for (const row of data.accounts) {
    if (!row?.username || normalizeUsername(row.username) !== row.username || names.has(row.username)
        || typeof row.enabled !== 'boolean' || !/^[0-9a-f]{32}$/.test(row.salt)
        || !/^[0-9a-f]{32}$/.test(row.version) || !/^[0-9a-f]{64}$/.test(row.hash)) {
      throw new Error('The account data is corrupted. No changes were made.');
    }
    names.add(row.username);
  }
  return data.accounts;
}

export async function authenticate(username, password) {
  const id = normalizeUsername(username);
  if (!id || !validPassword(password)) return null;
  const row = (await load()).find(entry => entry.username === id);
  // A missing or disabled account still performs the same expensive work.
  const key = await passwordKey(password, row?.salt ?? '0'.repeat(32));
  const match = timingSafeEqual(key, row ? Buffer.from(row.hash, 'hex') : Buffer.alloc(32));
  return match && row?.enabled ? { username: id, version: row.version } : null;
}

export async function isActive(username, version) {
  const id = normalizeUsername(username);
  if (!id || typeof version !== 'string') return false;
  return (await load()).some(row => row.username === id && row.enabled && row.version === version);
}

export async function listAccounts() {
  return (await load()).map(({ username, enabled }) => ({ username, enabled }));
}

async function save(accounts) {
  const temp = file + '.' + token() + '.tmp';
  const out = await open(temp, 'wx', 0o600);
  try {
    try {
      await out.writeFile(JSON.stringify({ format: 1, accounts }, null, 2) + '\n');
      await out.sync();
    } finally {
      await out.close();
    }
    await rename(temp, file);
  } catch (error) {
    await unlink(temp).catch(() => {});
    throw error;
  }
}

// Only the CLI calls this function. Never accept an action from an HTTP request.
export async function changeAccount(action, username, password) {
  const id = normalizeUsername(username);
  if (!id || !['add', 'passwd', 'disable', 'enable'].includes(action)) throw new Error('Invalid username or action.');
  let credentials;
  if (action === 'add' || action === 'passwd') {
    if (!validPassword(password)) throw new Error('Use 12–256 characters with no line breaks or null characters.');
    const salt = token();
    credentials = { salt, hash: (await passwordKey(password, salt)).toString('hex') };
  }
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const stat = await lstat(dir);
  if (!stat.isDirectory()) throw new Error('Use a dedicated directory for account data.');
  if (process.platform !== 'win32' && (stat.mode & 0o077)) throw new Error('Set the permissions on the account data directory to 0700.');
  // Serialize writers. Readers see either complete snapshot via rename.
  const lock = file + '.lock';
  const guard = await open(lock, 'wx', 0o600).catch(error => {
    if (error.code === 'EEXIST') throw new Error('Account data is locked. Try again later.');
    throw error;
  });
  try {
    const rows = await load();
    const row = rows.find(entry => entry.username === id);
    if (action === 'add') {
      if (row) throw new Error('That account already exists.');
      rows.push({ username: id, enabled: true, version: token(), ...credentials });
    } else {
      if (!row) throw new Error('Account not found.');
      if (action === 'passwd') Object.assign(row, credentials);
      else {
        const enabled = action === 'enable';
        if (row.enabled === enabled) return;
        row.enabled = enabled;
      }
      row.version = token();
    }
    await save(rows);
  } finally {
    await guard.close();
    await unlink(lock);
  }
}
