// Storage for the Imdad site.
//
// One DATABASE_URL drives this: set it to a Postgres connection string
// (Render Postgres, Neon, Supabase) and data survives restarts and redeploys.
// With no DATABASE_URL the server falls back to a JSON file on local disk,
// which is only meant for local development.
const fs = require('fs');
const path = require('path');

const URL_ENV = process.env.DATABASE_URL || '';
const JSON_PATH = process.env.LOCAL_DB || path.join(__dirname, '.data', 'imdad.json');

let pool = null;
let ready = null;

function usePostgres() {
  return Boolean(URL_ENV);
}

function pg() {
  if (!pool) {
    const { Pool } = require('pg');
    pool = new Pool({ connectionString: URL_ENV, ssl: URL_ENV.includes('localhost') ? false : { rejectUnauthorized: false } });
  }
  return pool;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS members (
  uid TEXT PRIMARY KEY,
  username TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'Member',
  klass TEXT NOT NULL DEFAULT '',
  pass_hash TEXT NOT NULL,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE members ADD COLUMN IF NOT EXISTS username TEXT NOT NULL DEFAULT '';
UPDATE members SET username = uid WHERE username = '';
CREATE UNIQUE INDEX IF NOT EXISTS members_username_lower_idx ON members (lower(username));
CREATE TABLE IF NOT EXISTS site_copy (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS books (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  writer TEXT NOT NULL DEFAULT '',
  year TEXT NOT NULL DEFAULT '',
  file TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS submissions (
  id SERIAL PRIMARY KEY,
  member_uid TEXT NOT NULL,
  title TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS marks (
  id SERIAL PRIMARY KEY,
  member_uid TEXT NOT NULL,
  program TEXT NOT NULL,
  marks INTEGER NOT NULL DEFAULT 0,
  awarded_on DATE NOT NULL DEFAULT CURRENT_DATE
);
`;

function emptyLocal() {
  return { members: [], site_copy: {}, books: [], submissions: [], marks: [], seq: { submissions: 0, marks: 0 } };
}

function readLocal() {
  try {
    return JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));
  } catch {
    return emptyLocal();
  }
}

function writeLocal(data) {
  fs.mkdirSync(path.dirname(JSON_PATH), { recursive: true });
  fs.writeFileSync(JSON_PATH, JSON.stringify(data, null, 2));
}

async function init() {
  if (ready) return ready;
  ready = (async () => {
    if (usePostgres()) {
      await pg().query(SCHEMA);
      return;
    }
    if (!fs.existsSync(JSON_PATH)) writeLocal(emptyLocal());
  })();
  return ready;
}

// --- members -----------------------------------------------------------
async function listMembers() {
  await init();
  if (usePostgres()) {
    const { rows } = await pg().query('SELECT uid, username, name, role, klass, is_admin, created_at FROM members ORDER BY created_at ASC');
    return rows;
  }
  return readLocal().members.map(({ pass_hash, ...rest }) => rest);
}

async function findMemberByUsername(username) {
  await init();
  const clean = String(username || '').trim();
  if (usePostgres()) {
    const { rows } = await pg().query('SELECT * FROM members WHERE lower(username) = lower($1)', [clean]);
    return rows[0] || null;
  }
  return readLocal().members.find(m => String(m.username || m.uid).toLowerCase() === clean.toLowerCase()) || null;
}

async function findMember(uid) {
  await init();
  if (usePostgres()) {
    const { rows } = await pg().query('SELECT * FROM members WHERE upper(uid) = upper($1)', [String(uid || '').trim()]);
    return rows[0] || null;
  }
  const data = readLocal();
  return data.members.find(m => m.uid.toUpperCase() === String(uid || '').trim().toUpperCase()) || null;
}

async function upsertMember({ uid, username, name, role, klass, passHash, isAdmin }) {
  await init();
  const cleanUid = String(uid || '').trim().toUpperCase();
  if (usePostgres()) {
    const { rows } = await pg().query(
      `INSERT INTO members (uid, username, name, role, klass, pass_hash, is_admin)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (uid) DO UPDATE SET username = EXCLUDED.username, name = EXCLUDED.name, role = EXCLUDED.role,
         klass = EXCLUDED.klass, pass_hash = COALESCE(NULLIF(EXCLUDED.pass_hash, ''), members.pass_hash),
         is_admin = EXCLUDED.is_admin
       RETURNING uid, username, name, role, klass, is_admin`,
      [cleanUid, String(username || cleanUid).trim(), name || '', role || 'Member', klass || '', passHash || '', Boolean(isAdmin)]);
    return rows[0];
  }
  const data = readLocal();
  const existing = data.members.find(m => m.uid === cleanUid);
  if (existing) {
    existing.username = String(username || cleanUid).trim();
    existing.name = name || '';
    existing.role = role || 'Member';
    existing.klass = klass || '';
    if (passHash) existing.pass_hash = passHash;
    existing.is_admin = Boolean(isAdmin);
  } else {
    data.members.push({
      uid: cleanUid, username: String(username || cleanUid).trim(), name: name || '', role: role || 'Member', klass: klass || '',
      pass_hash: passHash || '', is_admin: Boolean(isAdmin), created_at: new Date().toISOString()
    });
  }
  writeLocal(data);
  return findMember(cleanUid);
}

async function deleteMember(uid) {
  await init();
  if (usePostgres()) {
    await pg().query('DELETE FROM members WHERE upper(uid) = upper($1)', [uid]);
    return;
  }
  const data = readLocal();
  data.members = data.members.filter(m => m.uid.toUpperCase() !== String(uid).toUpperCase());
  writeLocal(data);
}

// --- site copy ---------------------------------------------------------
async function getCopy() {
  await init();
  if (usePostgres()) {
    const { rows } = await pg().query('SELECT key, value FROM site_copy');
    return Object.fromEntries(rows.map(r => [r.key, r.value]));
  }
  return readLocal().site_copy;
}

async function setCopy(key, value) {
  await init();
  if (usePostgres()) {
    await pg().query(
      `INSERT INTO site_copy (key, value) VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [key, value]);
    return;
  }
  const data = readLocal();
  data.site_copy[key] = value;
  writeLocal(data);
}

// --- books -------------------------------------------------------------
async function listBooks() {
  await init();
  if (usePostgres()) {
    const { rows } = await pg().query('SELECT * FROM books ORDER BY created_at ASC');
    return rows;
  }
  return readLocal().books;
}

async function upsertBook(book) {
  await init();
  const id = String(book.id || book.title || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `book-${Date.now()}`;
  if (usePostgres()) {
    const { rows } = await pg().query(
      `INSERT INTO books (id, title, kind, category, writer, year, file)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title, kind=EXCLUDED.kind,
         category=EXCLUDED.category, writer=EXCLUDED.writer, year=EXCLUDED.year, file=EXCLUDED.file
       RETURNING *`,
      [id, book.title || '', book.kind || '', book.category || '', book.writer || '', book.year || '', book.file || '']);
    return rows[0];
  }
  const data = readLocal();
  const existing = data.books.find(b => b.id === id);
  const record = { id, title: book.title || '', kind: book.kind || '', category: book.category || '', writer: book.writer || '', year: book.year || '', file: book.file || '', created_at: existing ? existing.created_at : new Date().toISOString() };
  data.books = existing ? data.books.map(b => (b.id === id ? record : b)) : [...data.books, record];
  writeLocal(data);
  return record;
}

async function deleteBook(id) {
  await init();
  if (usePostgres()) {
    await pg().query('DELETE FROM books WHERE id = $1', [id]);
    return;
  }
  const data = readLocal();
  data.books = data.books.filter(b => b.id !== id);
  writeLocal(data);
}

// --- submissions -------------------------------------------------------
async function listSubmissions() {
  await init();
  if (usePostgres()) {
    const { rows } = await pg().query('SELECT * FROM submissions ORDER BY created_at DESC');
    return rows;
  }
  return [...readLocal().submissions].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
}

async function addSubmission({ memberUid, title, lang, kind, body }) {
  await init();
  if (usePostgres()) {
    const { rows } = await pg().query(
      'INSERT INTO submissions (member_uid, title, lang, kind, body) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [memberUid, title, lang, kind, body]);
    return rows[0];
  }
  const data = readLocal();
  data.seq.submissions += 1;
  const record = {
    id: data.seq.submissions, member_uid: memberUid, title, lang, kind, body,
    status: 'new', created_at: new Date().toISOString(), updated_at: new Date().toISOString()
  };
  data.submissions.push(record);
  writeLocal(data);
  return record;
}

async function updateSubmission(id, { title, lang, kind, body, status }) {
  await init();
  if (usePostgres()) {
    const { rows } = await pg().query(
      `UPDATE submissions SET title=$2, lang=$3, kind=$4, body=$5, status=$6, updated_at=now()
       WHERE id=$1 RETURNING *`, [id, title, lang, kind, body, status]);
    return rows[0] || null;
  }
  const data = readLocal();
  const record = data.submissions.find(s => String(s.id) === String(id));
  if (!record) return null;
  Object.assign(record, { title, lang, kind, body, status, updated_at: new Date().toISOString() });
  writeLocal(data);
  return record;
}

async function deleteSubmission(id) {
  await init();
  if (usePostgres()) {
    await pg().query('DELETE FROM submissions WHERE id = $1', [id]);
    return;
  }
  const data = readLocal();
  data.submissions = data.submissions.filter(s => String(s.id) !== String(id));
  writeLocal(data);
}

// --- marks -------------------------------------------------------------
async function listMarks() {
  await init();
  if (usePostgres()) {
    const { rows } = await pg().query('SELECT * FROM marks ORDER BY awarded_on DESC, id DESC');
    return rows;
  }
  return [...readLocal().marks].sort((a, b) => (a.awarded_on < b.awarded_on ? 1 : -1));
}

async function addMark({ memberUid, program, marks, awardedOn }) {
  await init();
  if (usePostgres()) {
    const { rows } = await pg().query(
      'INSERT INTO marks (member_uid, program, marks, awarded_on) VALUES ($1,$2,$3,COALESCE($4, CURRENT_DATE)) RETURNING *',
      [memberUid, program, marks, awardedOn || null]);
    return rows[0];
  }
  const data = readLocal();
  data.seq.marks += 1;
  const record = { id: data.seq.marks, member_uid: memberUid, program, marks: Number(marks) || 0, awarded_on: awardedOn || new Date().toISOString().slice(0, 10) };
  data.marks.push(record);
  writeLocal(data);
  return record;
}

async function deleteMark(id) {
  await init();
  if (usePostgres()) {
    await pg().query('DELETE FROM marks WHERE id = $1', [id]);
    return;
  }
  const data = readLocal();
  data.marks = data.marks.filter(m => String(m.id) !== String(id));
  writeLocal(data);
}

module.exports = {
  usePostgres, init, listMembers, findMember, findMemberByUsername, upsertMember, deleteMember,
  getCopy, setCopy, listBooks, upsertBook, deleteBook,
  listSubmissions, addSubmission, updateSubmission, deleteSubmission,
  listMarks, addMark, deleteMark
};
