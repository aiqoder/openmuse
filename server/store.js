import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID, randomBytes, createCipheriv, createDecipheriv } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

export const dir = process.env.OPENMUSE_DATA
  ? resolve(process.env.OPENMUSE_DATA)
  : fileURLToPath(new URL('../data/', import.meta.url))
mkdirSync(dir, { recursive: true, mode: 0o700 })
const keyFile = join(dir, 'key')
try {
  writeFileSync(keyFile, randomBytes(32), { flag: 'wx', mode: 0o600 })
} catch (e) {
  if (e.code !== 'EEXIST') throw e
}
const key = readFileSync(keyFile)
export function encrypt(value) {
  if (!value) return ''
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', key, iv)
  return Buffer.concat([iv, cipher.update(value, 'utf8'), cipher.final(), cipher.getAuthTag()]).toString(
    'base64',
  )
}
export function decrypt(value) {
  if (!value) return ''
  const b = Buffer.from(value, 'base64'),
    cipher = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12))
  cipher.setAuthTag(b.subarray(-16))
  return Buffer.concat([cipher.update(b.subarray(12, -16)), cipher.final()]).toString()
}

const mask = process.umask(0o077)
const db = new DatabaseSync(join(dir, 'openmuse.sqlite'))
process.umask(mask)
db.exec(`
 PRAGMA journal_mode=WAL;
 PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS objects(
   id TEXT PRIMARY KEY, kind TEXT NOT NULL, data TEXT NOT NULL, updated INTEGER NOT NULL
 );
 CREATE TABLE IF NOT EXISTS messages(
   id TEXT PRIMARY KEY, chat TEXT NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
   role TEXT NOT NULL, content TEXT NOT NULL, extra TEXT NOT NULL, created INTEGER NOT NULL
 );
 CREATE INDEX IF NOT EXISTS byChat ON messages(chat);
 UPDATE messages SET extra=json_set(extra,'$.status','stopped')
 WHERE json_extract(extra,'$.status')='running';
`)
export const one = (sql, ...p) => db.prepare(sql).get(...p)
export const all = (sql, ...p) => db.prepare(sql).all(...p)
export const exec = (sql, ...p) => db.prepare(sql).run(...p)
export function transaction(fn) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
export const id = () => randomUUID()
const unpack = (r) => r && { ...JSON.parse(r.data), id: r.id, updated: r.updated }
export const list = (kind) =>
  all('SELECT * FROM objects WHERE kind=? ORDER BY updated DESC,rowid DESC', kind).map(unpack)
export const get = (kind, key) => key && unpack(one('SELECT * FROM objects WHERE id=? AND kind=?', key, kind))
export function put(kind, { id: key = id(), updated, ...data }) {
  const now = Date.now()
  exec(
    `INSERT INTO objects VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE
    SET data=excluded.data,updated=excluded.updated WHERE kind=excluded.kind`,
    key,
    kind,
    JSON.stringify(data),
    now,
  )
  return key
}
export const remove = (kind, key) => exec('DELETE FROM objects WHERE kind=? AND id=?', kind, key)
export function log(title, chat = '') {
  put('activity', { title, chat })
  exec(
    "DELETE FROM objects WHERE kind='activity' AND rowid NOT IN (SELECT rowid FROM objects WHERE kind='activity' ORDER BY rowid DESC LIMIT 200)",
  )
}
export function check(ok, message = '请求无效') {
  if (!ok) throw Object.assign(new Error(message), { status: 400 })
}
export function str(s, max = 200, required = true) {
  check(
    typeof s === 'string' && s.length <= max && (!required || s.trim()),
    '请填写有效内容，最多 ' + max + ' 个字符',
  )
  return s.trim()
}
export function profile() {
  return (
    get('profile', 'user') || {
      id: 'user',
      name: '本地用户',
      assistant: 'OpenMuse',
      instructions: '',
      model: '',
    }
  )
}
export function history(chat, limit = 0) {
  const rows = limit
    ? all('SELECT * FROM messages WHERE chat=? ORDER BY rowid DESC LIMIT ?', chat, limit).reverse()
    : all('SELECT * FROM messages WHERE chat=? ORDER BY rowid', chat)
  return rows.map(({ extra, ...r }) => ({ ...r, ...JSON.parse(extra) }))
}
export function append(chat, role, content, extra) {
  const key = id()
  exec(
    'INSERT INTO messages VALUES(?,?,?,?,?,?)',
    key,
    chat,
    role,
    content,
    JSON.stringify(extra),
    Date.now(),
  )
  return key
}
export const update = (key, content, extra) =>
  exec('UPDATE messages SET content=?, extra=? WHERE id=?', content, JSON.stringify(extra), key)
