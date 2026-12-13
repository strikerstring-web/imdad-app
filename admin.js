// Admin area: separate role, its own session cookie, checked on the server.
// Routes are mounted from server.js.
const crypto = require('crypto');
const { layout, esc } = require('./pages');
const db = require('./db');

const ADMIN_COOKIE = 'imdad_admin';
const WEEK = 7 * 24 * 60 * 60;
const SECRET = process.env.SESSION_SECRET || '';

const COPY_KEYS = [
  ['tagline', 'Sign-in page: tagline'],
  ['logo_url', 'Logo image URL'],
  ['home_intro', 'Home: first paragraph'],
  ['home_second', 'Home: second paragraph'],
  ['contact_note', 'Contact line']
];

const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
const sign = (payload) => crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');

function makeToken(uid) {
  const payload = Buffer.from(JSON.stringify({ uid, admin: true, exp: Date.now() + WEEK * 1000 })).toString('base64url');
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

async function currentAdmin(req) {
  if (!SECRET) return null;
  const token = readCookie(req, ADMIN_COOKIE);
  if (!token || !token.includes('.')) return null;
  const [payload, signature] = token.split('.');
  if (sign(payload) !== signature) return null;
  let data;
  try {
    data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (!data.admin || !data.exp || data.exp < Date.now()) return null;
  const member = await db.findMember(data.uid);
  if (!member || !member.is_admin) return null;
  return { uid: member.uid, name: member.name, role: member.role };
}

const adminCookie = (value, maxAge) =>
  `${ADMIN_COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

const adminNav = (active) => `<nav class="nav admin-nav">
  <a href="/admin"${active === 'dash' ? ' class="is-on"' : ''}>Overview</a>
  <a href="/admin/members"${active === 'members' ? ' class="is-on"' : ''}>Members</a>
  <a href="/admin/committee"${active === 'committee' ? ' class="is-on"' : ''}>Committee</a>
  <a href="/admin/content"${active === 'content' ? ' class="is-on"' : ''}>Site text</a>
  <a href="/admin/books"${active === 'books' ? ' class="is-on"' : ''}>Books</a>
  <a href="/admin/submissions"${active === 'submissions' ? ' class="is-on"' : ''}>Submissions</a>
  <a href="/admin/marks"${active === 'marks' ? ' class="is-on"' : ''}>Marks</a>
  <form method="post" action="/admin/logout" class="inline"><button type="submit">Sign out</button></form>
</nav>`;

const adminLayout = ({ title, active, body }) => layout({
  title: `Admin · ${title}`,
  active: 'admin',
  member: null,
  body: `<p class="eyebrow">IMDAD ADMIN</p>${adminNav(active)}${body}`
});

const notice = (message, isError = false) =>
  message ? `<p class="${isError ? 'error' : 'note'}" role="status">${esc(message)}</p>` : '';

function setupPage({ error = '' } = {}) {
  return layout({
    title: 'Admin setup', active: 'admin', member: null,
    body: `
    <p class="eyebrow">IMDAD ADMIN</p>
    <h1 class="page-title">Create the first admin</h1>
    <p class="note">This page works only while no admin exists. It closes itself once one is created.</p>
    <form class="login" method="post" action="/admin/setup">
      <label class="field"><span>Your name</span><input name="name" required></label>
      <label class="field"><span>UID</span><input name="uid" required></label>
      <label class="field"><span>Admin username</span><input name="username" autocomplete="username" required></label>
      <label class="field"><span>Password (at least 8 characters)</span><input name="password" type="password" required minlength="8"></label>
      ${error ? `<p class="error" role="alert">${esc(error)}</p>` : ''}
      <button class="primary" type="submit">Create admin</button>
    </form>`
  });
}

function loginPage({ error = '' } = {}) {
  return layout({
    title: 'Admin sign in', active: 'admin', member: null,
    body: `
    <p class="eyebrow">IMDAD ADMIN</p>
    <h1 class="page-title">Admin sign in</h1>
    <form class="login" method="post" action="/admin/login">
      <label class="field"><span>Username</span><input name="username" autocomplete="username" required></label>
      <label class="field"><span>Password</span><input name="password" type="password" autocomplete="current-password" required></label>
      ${error ? `<p class="error" role="alert">${esc(error)}</p>` : ''}
      <button class="primary" type="submit">Sign in</button>
    </form>`
  });
}

function dashboardPage({ admin, counts, storage }) {
  const cards = [
    ['/admin/members', 'Members', `${counts.members} on the list`],
    ['/admin/committee', 'Committee', 'Manage office bearers'],
    ['/admin/books', 'Books', `${counts.books} published`],
    ['/admin/submissions', 'Submissions', `${counts.submissions} received`],
    ['/admin/marks', 'Marks', `${counts.marks} entries`],
    ['/admin/content', 'Site text', 'Edit the words on the public pages']
  ].map(([href, title, desc]) =>
    `<a class="card" href="${href}"><span class="t">${title}</span><span class="d">${desc}</span></a>`).join('');
  return adminLayout({
    title: 'Overview', active: 'dash',
    body: `<h1 class="page-title">Overview</h1>
      <p class="note">Signed in as ${esc(admin.name || admin.uid)}. Storage: ${esc(storage)}.</p>
      <div class="cards">${cards}</div>`
  });
}

function membersPage({ members, message, isError }) {
  const rows = members.map(m => `<tr>
      <td>${esc(m.uid)}</td>
      <td>${esc(m.username || m.uid)}</td>
      <td>${esc(m.name)}</td>
      <td>${esc(m.role)}</td>
      <td>${esc(m.klass || '—')}</td>
      <td>${m.is_admin ? 'Admin' : 'Member'}</td>
      <td>
        <form method="post" action="/admin/members/delete" class="inline" onsubmit="return confirm('Remove this member?')">
          <input type="hidden" name="uid" value="${esc(m.uid)}">
          <button class="ghost" type="submit">Remove</button>
        </form>
      </td>
    </tr>`).join('');
  return adminLayout({
    title: 'Members', active: 'members',
    body: `<h1 class="page-title">Members</h1>
      ${notice(message, isError)}
      <form method="post" action="/admin/members/seed" style="margin:16px 0">
        <button class="primary" type="submit">Add the 15 provided members</button>
      </form>
      <p class="note">For these accounts, the UID is both the username and the temporary initial password. Members can change it from My details.</p>
      <table class="sheet">
        <thead><tr><th>UID</th><th>Username</th><th>Name</th><th>Role</th><th>Class</th><th>Access</th><th></th></tr></thead>
        <tbody>${rows || '<tr><td colspan="7">No members yet.</td></tr>'}</tbody>
      </table>
      <h2 class="sec-label" style="margin-top:30px"><span>01</span><h2>Add or update a member</h2></h2>
      <form class="login" method="post" action="/admin/members">
        <label class="field"><span>UID</span><input name="uid" required></label>
        <label class="field"><span>Username</span><input name="username" required></label>
        <label class="field"><span>Name</span><input name="name" required></label>
        <label class="field"><span>Role</span><input name="role" placeholder="Member"></label>
        <label class="field"><span>Class</span><input name="klass" placeholder="D1"></label>
        <label class="field"><span>Password (leave empty to keep the current one)</span><input name="password" type="password"></label>
        <button class="primary" type="submit">Save member</button>
      </form>`
  });
}

function committeePage({ committee = [], message = '', isError = false }) {
  const value = committee.map(([role, name]) => `${role} | ${name}`).join('\\n');
  return adminLayout({
    title: 'Committee', active: 'committee',
    body: `<h1 class="page-title">Committee members</h1>
      ${notice(message, isError)}
      <p class="note">Add one person per line using: Position | Name. Edit a line to update a member; delete a line to remove one.</p>
      <form class="login" method="post" action="/admin/committee">
        <label class="field"><span>Positions and names</span><textarea name="committee" rows="10" spellcheck="false">${esc(value)}</textarea></label>
        <button class="primary" type="submit">Save committee</button>
      </form>
      <p class="note" style="margin-top:18px">These details appear on the public Committee page.</p>`
  });
}

function contentPage({ copy, keys, message }) {
  const fields = keys.map(([key, label]) => `<label class="field"><span>${esc(label)}</span>
      <textarea name="${esc(key)}" rows="3">${esc(copy[key] || '')}</textarea>
    </label>`).join('');
  return adminLayout({
    title: 'Site text', active: 'content',
    body: `<h1 class="page-title">Site text</h1>
      ${notice(message)}
      <p class="note">These lines appear on the public pages. Empty fields fall back to the built-in text.</p>
      <form class="login" method="post" action="/admin/content">${fields}
        <button class="primary" type="submit">Save text</button>
      </form>`
  });
}

function booksPage({ books, message }) {
  const rows = books.map(b => `<tr>
      <td>${esc(b.title)}</td>
      <td>${esc(b.category || '—')}</td>
      <td>${esc(b.kind || '—')}</td>
      <td>${esc(b.writer || '—')}</td>
      <td>${b.file ? esc(b.file) : 'PDF to be added'}</td>
      <td>
        <form method="post" action="/admin/books/delete" class="inline" onsubmit="return confirm('Remove this book?')">
          <input type="hidden" name="id" value="${esc(b.id)}">
          <button class="ghost" type="submit">Remove</button>
        </form>
      </td>
    </tr>`).join('');
  return adminLayout({
    title: 'Books', active: 'books',
    body: `<h1 class="page-title">Books</h1>
      ${notice(message)}
      <table class="sheet">
        <thead><tr><th>Title</th><th>Category</th><th>Type</th><th>Author</th><th>File</th><th></th></tr></thead>
        <tbody>${rows || '<tr><td colspan="6">No books yet.</td></tr>'}</tbody>
      </table>
      <h2 class="sec-label" style="margin-top:30px"><span>01</span><h2>Publish a book</h2></h2>
      <form class="login" method="post" action="/admin/books">
        <label class="field"><span>Title (as printed)</span><input name="title" required></label>
        <label class="field"><span>Category</span><input name="category" placeholder="Story collection"></label>
        <label class="field"><span>Type</span><input name="kind" placeholder="Book"></label>
        <label class="field"><span>Author (as printed)</span><input name="writer"></label>
        <label class="field"><span>Year</span><input name="year"></label>
        <label class="field"><span>PDF path (upload the file to the repository, e.g. /jeevidha.pdf)</span><input name="file" placeholder="/name.pdf"></label>
        <button class="primary" type="submit">Publish</button>
      </form>`
  });
}

function submissionsPage({ submissions, message }) {
  const rows = submissions.map(s => `<tr>
      <td>${esc(s.member_uid)}</td>
      <td>${esc(s.title)}</td>
      <td>${esc(s.lang)} · ${esc(s.kind)}</td>
      <td>${esc(s.status)}</td>
      <td><a href="/admin/submissions/${esc(String(s.id))}">Open</a></td>
    </tr>`).join('');
  return adminLayout({
    title: 'Submissions', active: 'submissions',
    body: `<h1 class="page-title">Submissions</h1>
      ${notice(message)}
      <table class="sheet">
        <thead><tr><th>Member</th><th>Title</th><th>Language · type</th><th>Status</th><th></th></tr></thead>
        <tbody>${rows || '<tr><td colspan="5">Nothing submitted yet.</td></tr>'}</tbody>
      </table>`
  });
}

function submissionEditPage({ submission, message }) {
  const s = submission;
  return adminLayout({
    title: 'Edit submission', active: 'submissions',
    body: `<p style="margin:0 0 6px"><a href="/admin/submissions">&#8592; Submissions</a></p>
      <h1 class="page-title">${esc(s.title)}</h1>
      <p class="note">From ${esc(s.member_uid)} · ${esc(String(s.created_at).slice(0, 10))}</p>
      ${notice(message)}
      <form class="login" method="post" action="/admin/submissions/${esc(String(s.id))}">
        <label class="field"><span>Title</span><input name="title" value="${esc(s.title)}" required></label>
        <label class="field"><span>Language</span><input name="lang" value="${esc(s.lang)}"></label>
        <label class="field"><span>Type</span><input name="kind" value="${esc(s.kind)}"></label>
        <label class="field"><span>Status</span>
          <select name="status">
            ${['new', 'reviewing', 'accepted', 'published', 'rejected']
              .map(v => `<option value="${v}"${s.status === v ? ' selected' : ''}>${v}</option>`).join('')}
          </select>
        </label>
        <label class="field"><span>Writing</span><textarea name="body" rows="14" required>${esc(s.body)}</textarea></label>
        <button class="primary" type="submit">Save</button>
      </form>`
  });
}

function marksPage({ members, marks, summary, message }) {
  const rows = summary.map(row => `<tr>
      <td>${esc(row.uid)}</td>
      <td>${esc(row.name)}</td>
      <td>${row.marks}</td>
      <td>${row.days}</td>
    </tr>`).join('');
  const entries = marks.map(m => `<tr>
      <td>${esc(m.member_uid)}</td>
      <td>${esc(m.program)}</td>
      <td>${m.marks}</td>
      <td>${esc(String(m.awarded_on).slice(0, 10))}</td>
      <td>
        <form method="post" action="/admin/marks/delete" class="inline">
          <input type="hidden" name="id" value="${esc(String(m.id))}">
          <button class="ghost" type="submit">Remove</button>
        </form>
      </td>
    </tr>`).join('');
  const options = members.map(m => `<option value="${esc(m.uid)}">${esc(m.name || m.uid)} (${esc(m.uid)})</option>`).join('');
  return adminLayout({
    title: 'Marks', active: 'marks',
    body: `<h1 class="page-title">Marks and days</h1>
      ${notice(message)}
      <table class="sheet">
        <thead><tr><th>UID</th><th>Name</th><th>Marks</th><th>Days submitted</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="4">No members yet.</td></tr>'}</tbody>
      </table>
      <h2 class="sec-label" style="margin-top:30px"><span>01</span><h2>Add marks</h2></h2>
      <form class="login" method="post" action="/admin/marks">
        <label class="field"><span>Member</span><select name="uid" required>${options}</select></label>
        <label class="field"><span>Program</span><input name="program" required></label>
        <label class="field"><span>Marks</span><input name="marks" type="number" value="0" required></label>
        <label class="field"><span>Date</span><input name="date" type="date"></label>
        <button class="primary" type="submit">Add</button>
      </form>
      <h2 class="sec-label" style="margin-top:30px"><span>02</span><h2>Entries</h2></h2>
      <table class="sheet">
        <thead><tr><th>Member</th><th>Program</th><th>Marks</th><th>Date</th><th></th></tr></thead>
        <tbody>${entries || '<tr><td colspan="5">No entries yet.</td></tr>'}</tbody>
      </table>`
  });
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

// Returns true when the request was handled here.
async function handle(req, res, url, helpers) {
  const { html, redirect } = helpers;
  const route = url.pathname.replace(/\/+$/, '') || '/';
  if (!route.startsWith('/admin')) return false;

  await db.init();
  const admins = (await db.listMembers()).filter(m => m.is_admin);

  if (route === '/admin/setup') {
    if (admins.length) { redirect(res, '/admin/login'); return true; }
    if (req.method === 'POST') {
      const form = await readBody(req);
      const uid = String(form.get('uid') || '').trim().toUpperCase();
      const name = String(form.get('name') || '').trim();
      const username = String(form.get('username') || '').trim();
      const password = String(form.get('password') || '');
      if (!uid || !username || !name || password.length < 8) {
        html(res, setupPage({ error: 'Fill every field; the password needs at least 8 characters.' }), 400);
        return true;
      }
      await db.upsertMember({ uid, username, name, role: 'Admin', klass: '', passHash: sha256(`${uid}:${password}`), isAdmin: true });
      redirect(res, '/admin/login', { 'Set-Cookie': adminCookie(makeToken(uid), WEEK) });
      return true;
    }
    html(res, setupPage({}));
    return true;
  }

  if (route === '/admin/login') {
    if (req.method === 'POST') {
      const form = await readBody(req);
      const username = String(form.get('username') || '').trim();
      const password = String(form.get('password') || '');
      const member = await db.findMemberByUsername(username);
      if (!member || !member.is_admin || member.pass_hash !== sha256(`${member.uid}:${password}`)) {
        html(res, loginPage({ error: 'That UID or password is not an admin account.' }), 401);
        return true;
      }
      redirect(res, '/admin', { 'Set-Cookie': adminCookie(makeToken(member.uid), WEEK) });
      return true;
    }
    if (admins.length === 0) { redirect(res, '/admin/setup'); return true; }
    html(res, loginPage({}));
    return true;
  }

  if (route === '/admin/logout' && req.method === 'POST') {
    redirect(res, '/admin/login', { 'Set-Cookie': adminCookie('', 0) });
    return true;
  }

  const admin = await currentAdmin(req);
  if (!admin) {
    redirect(res, admins.length ? '/admin/login' : '/admin/setup');
    return true;
  }

  const storage = db.usePostgres() ? 'Postgres' : 'local JSON file (not durable)';

  if (route === '/admin') {
    const [members, books, submissions, marks] = await Promise.all([
      db.listMembers(), db.listBooks(), db.listSubmissions(), db.listMarks()
    ]);
    html(res, dashboardPage({
      admin,
      counts: { members: members.length, books: books.length, submissions: submissions.length, marks: marks.length },
      storage
    }));
    return true;
  }

  if (route === '/admin/members') {
    if (req.method === 'POST') {
      const form = await readBody(req);
      const uid = String(form.get('uid') || '').trim().toUpperCase();
      const name = String(form.get('name') || '').trim();
      const username = String(form.get('username') || '').trim();
      const password = String(form.get('password') || '');
      const existing = await db.findMember(uid);
      if (!username || (!existing && password.length < 8)) {
        html(res, membersPage({ members: await db.listMembers(), message: 'A new member needs a password of at least 8 characters.', isError: true }), 400);
        return true;
      }
      await db.upsertMember({
        uid,
        username,
        name,
        role: String(form.get('role') || 'Member').trim() || 'Member',
        klass: String(form.get('klass') || '').trim(),
        passHash: password ? sha256(`${uid}:${password}`) : '',
        isAdmin: false
      });
      redirect(res, '/admin/members');
      return true;
    }
    html(res, membersPage({ members: await db.listMembers() }));
    return true;
  }

  if (route === '/admin/members/seed' && req.method === 'POST') {
    const initialMembers = [
      ['420042', 'MUHAMMED RABEEH'], ['420044', 'MUHAMMED ADHIL'],
      ['420047', 'MUHAMMED MIDLAJ'], ['420051', 'MUHAMMED RIFAN'],
      ['420053', 'MUHAMMED SHARBAS'], ['420107', 'MUHAMMED RAHDIL'],
      ['420116', 'MUHAMMED SINAN KP'], ['420118', 'MUHAMMED PV'],
      ['420119', 'MUHAMMED MIKDAD'], ['420123', 'MUHAMMED MUFLIH'],
      ['420126', 'AFNAN MK'], ['420127', 'MISHAL'],
      ['420129', 'MUHAMMED RAYAN'], ['420140', 'MUHAMMED MISBAH'],
      ['420261', 'MUHAIMIN NIYAS']
    ];
    for (const [uid, name] of initialMembers) {
      const existing = await db.findMember(uid);
      if (!existing) await db.upsertMember({
        uid, username: uid, name, role: 'Member', klass: '',
        passHash: sha256(`${uid}:${uid}`), isAdmin: false
      });
    }
    redirect(res, '/admin/members');
    return true;
  }

  if (route === '/admin/members/delete' && req.method === 'POST') {
    const form = await readBody(req);
    const uid = String(form.get('uid') || '');
    if (uid.toUpperCase() === admin.uid.toUpperCase()) {
      html(res, membersPage({ members: await db.listMembers(), message: 'You cannot remove the account you are signed in with.', isError: true }), 400);
      return true;
    }
    await db.deleteMember(uid);
    redirect(res, '/admin/members');
    return true;
  }

  if (route === '/admin/committee') {
    const copy = await db.getCopy();
    let committee = [];
    try { committee = JSON.parse(copy.committee_json || '[]'); } catch {}
    if (req.method === 'POST') {
      const form = await readBody(req);
      const lines = String(form.get('committee') || '').split(/\\r?\\n/).map(line => line.trim()).filter(Boolean);
      const parsed = [];
      for (const line of lines) {
        const split = line.indexOf('|');
        if (split < 1 || !line.slice(split + 1).trim()) {
          html(res, committeePage({ committee, message: 'Each line must contain a position and a name separated by |.', isError: true }), 400);
          return true;
        }
        parsed.push([line.slice(0, split).trim(), line.slice(split + 1).trim()]);
      }
      await db.setCopy('committee_json', JSON.stringify(parsed));
      html(res, committeePage({ committee: parsed, message: 'Committee saved.' }));
      return true;
    }
    if (!committee.length) committee = [['Convener', 'Muhammed Nabeel'], ['Chairman', ''], ['Treasurer', ''], ['Chief Editor', ''], ['Member', ''], ['Member', '']];
    html(res, committeePage({ committee }));
    return true;
  }

  if (route === '/admin/content') {
    if (req.method === 'POST') {
      const form = await readBody(req);
      for (const [key] of COPY_KEYS) await db.setCopy(key, String(form.get(key) || ''));
      html(res, contentPage({ copy: await db.getCopy(), keys: COPY_KEYS, message: 'Saved.' }));
      return true;
    }
    html(res, contentPage({ copy: await db.getCopy(), keys: COPY_KEYS }));
    return true;
  }

  if (route === '/admin/books') {
    if (req.method === 'POST') {
      const form = await readBody(req);
      const title = String(form.get('title') || '').trim();
      if (!title) {
        html(res, booksPage({ books: await db.listBooks(), message: 'A book needs a title.' }), 400);
        return true;
      }
      await db.upsertBook({
        title,
        category: String(form.get('category') || '').trim(),
        kind: String(form.get('kind') || '').trim(),
        writer: String(form.get('writer') || '').trim(),
        year: String(form.get('year') || '').trim(),
        file: String(form.get('file') || '').trim()
      });
      redirect(res, '/admin/books');
      return true;
    }
    html(res, booksPage({ books: await db.listBooks() }));
    return true;
  }

  if (route === '/admin/books/delete' && req.method === 'POST') {
    const form = await readBody(req);
    await db.deleteBook(String(form.get('id') || ''));
    redirect(res, '/admin/books');
    return true;
  }

  if (route === '/admin/submissions') {
    html(res, submissionsPage({ submissions: await db.listSubmissions() }));
    return true;
  }

  if (route.startsWith('/admin/submissions/')) {
    const id = route.split('/').pop();
    const list = await db.listSubmissions();
    const submission = list.find(s => String(s.id) === String(id));
    if (!submission) {
      html(res, submissionsPage({ submissions: list, message: 'That submission is gone.' }), 404);
      return true;
    }
    if (req.method === 'POST') {
      const form = await readBody(req);
      await db.updateSubmission(id, {
        title: String(form.get('title') || '').trim(),
        lang: String(form.get('lang') || '').trim(),
        kind: String(form.get('kind') || '').trim(),
        body: String(form.get('body') || ''),
        status: String(form.get('status') || 'new')
      });
      const fresh = (await db.listSubmissions()).find(s => String(s.id) === String(id));
      html(res, submissionEditPage({ submission: fresh, message: 'Saved.' }));
      return true;
    }
    html(res, submissionEditPage({ submission }));
    return true;
  }

  if (route === '/admin/marks') {
    if (req.method === 'POST') {
      const form = await readBody(req);
      await db.addMark({
        memberUid: String(form.get('uid') || '').trim(),
        program: String(form.get('program') || '').trim(),
        marks: Number(form.get('marks') || 0),
        awardedOn: String(form.get('date') || '') || null
      });
      redirect(res, '/admin/marks');
      return true;
    }
    const [members, marks, submissions] = await Promise.all([db.listMembers(), db.listMarks(), db.listSubmissions()]);
    const summary = members.map(m => {
      const days = new Set(submissions
        .filter(s => s.member_uid === m.uid)
        .map(s => String(s.created_at).slice(0, 10))).size;
      const total = marks
        .filter(x => x.member_uid === m.uid)
        .reduce((sum, x) => sum + Number(x.marks || 0), 0);
      return { uid: m.uid, name: m.name || m.uid, marks: total, days };
    }).sort((a, b) => b.marks - a.marks);
    html(res, marksPage({ members, marks, summary }));
    return true;
  }

  if (route === '/admin/marks/delete' && req.method === 'POST') {
    const form = await readBody(req);
    await db.deleteMark(String(form.get('id') || ''));
    redirect(res, '/admin/marks');
    return true;
  }

  redirect(res, '/admin');
  return true;
}

module.exports = { handle, currentAdmin, COPY_KEYS };
