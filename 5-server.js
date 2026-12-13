// Imdad Organization site: static pages, server-side member login, PDF reader.
// Node built-ins only, so Render needs no build step.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const pages = require('./pages');
const db = require('./db');
const adminRoutes = require('./admin');

const PORT = Number(process.env.PORT || 3000);
const SECRET = process.env.SESSION_SECRET || '';
const COOKIE = 'imdad_session';
const WEEK = 7 * 24 * 60 * 60;

const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.pdf': 'application/pdf',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

function members() {
  try {
    return JSON.parse(process.env.MEMBERS_JSON || '[]');
  } catch {
    return [];
  }
}

const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
const sign = (payload) => crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');

function makeToken(uid) {
  const payload = Buffer.from(JSON.stringify({ uid, exp: Date.now() + WEEK * 1000 })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

async function sessionMember(req) {
  if (!SECRET) return null;
  const token = readCookie(req, COOKIE);
  if (!token || !token.includes('.')) return null;
  const [payload, signature] = token.split('.');
  if (sign(payload) !== signature) return null;
  let data;
  try {
    data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (!data.exp || data.exp < Date.now()) return null;
  const record = await db.findMember(data.uid);
  if (!record) return null;
  return { uid: record.uid, username: record.username || record.uid, name: record.name, role: record.role, klass: record.klass || '' };
}

function cookieHeader(value, maxAge) {
  return `${COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

function html(res, body, status = 200) {
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(body);
}

function redirect(res, to, headers = {}) {
  res.writeHead(302, { Location: to, 'Cache-Control': 'no-store', ...headers });
  res.end();
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 1e6) req.destroy();
    });
    req.on('end', () => resolve(new URLSearchParams(data)));
  });
}

function serveFile(res, filePath) {
  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': path.extname(filePath) === '.pdf' ? 'public, max-age=300' : 'public, max-age=60'
    });
    res.end(data);
  });
}

async function handler(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const requestedPath = url.searchParams.get('__path');
  const route = requestedPath !== null
    ? `/${requestedPath}`.replace(/\/+$/, '') || '/'
    : url.pathname.replace(/\/+$/, '') || '/';
  await db.init();
  const member = await sessionMember(req);

  if (await adminRoutes.handle(req, res, url, { html, redirect })) return;

  if (route === '/app.css' || route === '/app.js' || route === '/reader.js' || route.endsWith('.pdf')) {
    const safe = path.normalize(route).replace(/^(\.\.[/\\])+/, '');
    const filePath = path.join(__dirname, safe);
    if (!filePath.startsWith(__dirname)) {
      res.writeHead(403).end();
      return;
    }
    serveFile(res, filePath);
    return;
  }

  if (route === '/join') {
    if (member) { redirect(res, '/home'); return; }
    if (req.method === 'POST') {
      const form = await readBody(req);
      const name = String(form.get('name') || '').trim();
      const uid = String(form.get('uid') || '').trim().toUpperCase();
      const password = String(form.get('password') || '');
      const confirm = String(form.get('confirm') || '');
      const values = { name, uid };
      if (!name || !uid) {
        html(res, pages.joinPage({ error: 'Add your name and UID.', values }), 400);
        return;
      }
      if (!/^[A-Z0-9._-]{3,32}$/.test(uid)) {
        html(res, pages.joinPage({ error: 'A UID can use letters, numbers, dot, dash or underscore.', values }), 400);
        return;
      }
      if (password.length < 8) {
        html(res, pages.joinPage({ error: 'Use a password of at least 8 characters.', values }), 400);
        return;
      }
      if (password !== confirm) {
        html(res, pages.joinPage({ error: 'The two passwords do not match.', values }), 400);
        return;
      }
      const existingUid = await db.findMember(uid);
      const existingName = await db.findMemberByUsername(uid);
      if (existingUid || existingName) {
        html(res, pages.joinPage({ error: 'That UID already has an account. Sign in instead.', values }), 409);
        return;
      }
      if (!SECRET) {
        html(res, pages.joinPage({ error: 'The server is not configured yet. Please try later.', values }), 500);
        return;
      }
      const record = await db.upsertMember({
        uid, username: uid, name, role: 'Member', klass: '',
        passHash: sha256(`${uid}:${password}`), isAdmin: false
      });
      redirect(res, '/home', { 'Set-Cookie': cookieHeader(makeToken(record.uid), WEEK) });
      return;
    }
    html(res, pages.joinPage({}));
    return;
  }

  if (route === '/' || route === '/login') {
    if (req.method === 'POST' && route === '/login') {
      const form = await readBody(req);
      const username = String(form.get('username') || '').trim();
      const password = String(form.get('password') || '');
      if (!SECRET) {
        html(res, pages.loginPage({ error: 'The server is not configured. Please tell the administrator.' }), 500);
        return;
      }
      const record = await db.findMemberByUsername(username);
      const hash = sha256(`${record ? record.uid : username}:${password}`);
      if (!record || record.pass_hash !== hash) {
        html(res, pages.loginPage({ error: 'That username or password is not correct.' }), 401);
        return;
      }
      redirect(res, '/home', { 'Set-Cookie': cookieHeader(makeToken(record.uid), WEEK) });
      return;
    }
    if (member) {
      redirect(res, '/home');
      return;
    }
    html(res, pages.loginPage({}));
    return;
  }

  if (route === '/logout' && req.method === 'POST') {
    redirect(res, '/login', { 'Set-Cookie': cookieHeader('', 0) });
    return;
  }

  // The site itself is public: visitors read the books without an account.
  if (route === '/home') return html(res, pages.homePage(member));
  if (route === '/books') return html(res, pages.booksPage(member));
  if (route === '/committee') {
    const copy = await db.getCopy();
    let committee = pages.COMMITTEE;
    try { if (copy.committee_json) committee = JSON.parse(copy.committee_json); } catch {}
    return html(res, pages.committeePage(member, committee));
  }
  if (route === '/read') {
    const book = pages.BOOKS.find(b => b.id === url.searchParams.get('id'));
    return html(res, pages.readPage(member, book));
  }

  if (route === '/member') {
    if (!member) return redirect(res, '/login');
    return html(res, pages.memberPage(member));
  }

  if (route === '/member/password') {
    if (!member) return redirect(res, '/login');
    if (req.method !== 'POST') return redirect(res, '/member');
    const form = await readBody(req);
    const currentPassword = String(form.get('currentPassword') || '');
    const newPassword = String(form.get('newPassword') || '');
    const confirmPassword = String(form.get('confirmPassword') || '');
    const record = await db.findMember(member.uid);
    if (!record || record.pass_hash !== sha256(`${record.uid}:${currentPassword}`)) {
      return html(res, pages.memberPage(member, { passwordStatus: 'Current password is incorrect.', passwordError: true }), 400);
    }
    if (newPassword.length < 8) {
      return html(res, pages.memberPage(member, { passwordStatus: 'New password must be at least 8 characters.', passwordError: true }), 400);
    }
    if (newPassword !== confirmPassword) {
      return html(res, pages.memberPage(member, { passwordStatus: 'The new passwords do not match.', passwordError: true }), 400);
    }
    await db.upsertMember({
      uid: record.uid, username: record.username || record.uid, name: record.name, role: record.role,
      klass: record.klass, passHash: sha256(`${record.uid}:${newPassword}`), isAdmin: Boolean(record.is_admin)
    });
    return html(res, pages.memberPage(member, { passwordStatus: 'Password updated successfully.' }));
  }

  if (route === '/submissions') {
    if (!member) return redirect(res, '/login');
    if (req.method === 'POST') {
      const form = await readBody(req);
      const title = String(form.get('title') || '').trim();
      const body = String(form.get('body') || '').trim();
      if (!title || !body) {
        return html(res, pages.submissionsPage(member, { status: 'Add a title and the writing.' }));
      }
      return html(res, pages.submissionsPage(member, {
        status: 'Storage is not connected yet. Copy your writing and pass it to the committee.'
      }), 503);
    }
    return html(res, pages.submissionsPage(member, {}));
  }

  html(res, pages.loginPage({ error: '' }), 404);
}

// The first admin comes from environment variables set in Render:
//   ADMIN_UID, ADMIN_PASSWORD (or ADMIN_PASSWORD_HASH), ADMIN_NAME (optional)
// Nothing is invented here and no password lives in the repository.
async function seedAdmin() {
  const uid = String(process.env.ADMIN_UID || '').trim().toUpperCase();
  if (!uid) return;
  const plain = process.env.ADMIN_PASSWORD || '';
  const hashed = process.env.ADMIN_PASSWORD_HASH || '';
  const passHash = hashed || (plain ? sha256(`${uid}:${plain}`) : '');
  if (!passHash) {
    console.log('ADMIN_UID set but no ADMIN_PASSWORD or ADMIN_PASSWORD_HASH; admin not seeded.');
    return;
  }
  await db.upsertMember({
    uid,
    username: process.env.ADMIN_USERNAME || uid,
    name: process.env.ADMIN_NAME || 'Admin',
    role: 'Admin',
    klass: '',
    passHash,
    isAdmin: true
  });
  console.log(`admin ready: ${uid}`);
}

if (require.main === module) {
  const server = http.createServer((req, res) => {
    Promise.resolve()
      .then(() => handler(req, res))
      .catch((error) => {
        console.error('request failed:', error && error.stack ? error.stack : error);
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Something went wrong. Please try again.');
        } else {
          res.end();
        }
      });
  });
  Promise.resolve()
    .then(() => db.init())
    .then(() => seedAdmin())
    .catch((error) => console.error('startup:', error.message))
    .finally(() => {
      server.listen(PORT, () => {
        console.log(`Imdad site on ${PORT}`);
      });
    });
}

module.exports = handler;
