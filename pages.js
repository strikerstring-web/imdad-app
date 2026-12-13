// Server-rendered pages. Every route is its own page; the layout is shared.
// Site copy is English. Book titles and authors stay as printed on the books.
const BOOKS = [
  { id: 'jeevitha', title: 'ജീവിത', kind: 'Magazine', category: 'Magazines', writer: '', year: '', file: '/jeevitha.pdf' },
  { id: 'jeevidha', title: 'ജീവിധ', kind: 'Book', category: 'Books', writer: 'മിസ്ബാഹ് പന്തിപ്പൊയിൽ', year: '', file: '/jeevidha.pdf' },
  { id: 'shall-we-speak', title: 'SHALL WE SPEAK ?', kind: 'Book', category: 'Books', writer: '', year: '', file: '/shall-we-speak.pdf' },
  { id: 'nizhalukalude-sakshi', title: 'നിഴലുകളുടെ സാക്ഷി', kind: 'Novel', category: 'Books', writer: 'മുഹമ്മദ് അദ്നാൻ', year: '', file: '/nizhalukalude-sakshi.pdf' },
  { id: 'card-08-july', title: 'Imdad Publishing Bureau card · 08 July', kind: 'Card', category: 'Cards', writer: '', year: '', file: '' },
  { id: 'card-11-july', title: 'Imdad Publishing Bureau card · 11 July', kind: 'Card', category: 'Cards', writer: '', year: '', file: '/imdad-card-11-july.pdf' }
];

const COMMITTEE = [
  ['Convener', 'മുഹമ്മദ് നബീൽ'],
  ['Chairman', ''],
  ['Treasurer', ''],
  ['Chief Editor', ''],
  ['Member', ''],
  ['Member', '']
];

const NAV = [
  ['/home', 'Home', 'home'],
  ['/books', 'Books', 'books'],
  ['/committee', 'Committee', 'committee']
];

const BLANK = 'To be added';
const BLANK_DETAILS = 'Details to be added';

const esc = (value) => String(value == null ? '' : value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function nav(active, member) {
  return `<header class="bar"><div class="wrap"><div class="bar-in">
    <a class="brand" href="/home">ഇംദാദ് <span class="lat">/ IMDAD</span></a>
  </div></div></header>`;
}

function bottomNav(active, member) {
  const links = [
    ['/home', 'Home', 'home'],
    ['/books', 'Books', 'books'],
    ['/committee', 'Committee', 'committee']
  ];
  if (member) links.push(['/member', 'My Details', 'member']);
  const items = links.map(([href, label, key]) =>
    `<a href="${href}"${key === active ? ' class="is-on"' : ''}>${label}</a>`).join('');
  const signout = member
    ? `<form method="post" action="/logout"><button type="submit">Sign out</button></form>`
    : `<a href="/login">Sign in</a><a href="/join">Join</a>`;
  return `<nav class="bottom-nav">${items}${signout}</nav>`;
}

function layout({ title, active, member, body }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Imdad Organization</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%230D1420'/%3E%3Ctext x='16' y='23' font-family='serif' font-size='19' fill='%23FAFAF7' text-anchor='middle'%3E%D8%A5%3C/text%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Anek+Malayalam:wght@400;500;600;700&family=Amiri:wght@400;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/app.css">
<script src="/app.js" defer></script>
</head>
<body>
${active === 'login' ? '' : nav(active, member)}
<div class="wrap">
<main class="page">
${body}
</main>
</div>
${active === 'login' ? '' : bottomNav(active, member)}
<footer><div class="wrap"><div class="f">
  <span>Imdad Organization · Under SIASA</span><span>2026</span>
</div></div></footer>
</body>
</html>`;
}

function committeeList(committee = COMMITTEE) {
  const rows = committee.map(([role, name]) => `<li><span class="role">${esc(role)}</span>` +
    (name ? `<span class="who">${esc(name)}</span>` : `<span class="blank">${BLANK}</span>`) + '</li>').join('');
  return `<ul class="roles">${rows || '<li><span class="blank">Committee details will be updated soon.</span></li>'}</ul>`;
}

function loginPage({ error = '' } = {}) {
  const body = `
  <div class="signin-shell">
    <div class="signin-brand">
      <div class="signin-mark" aria-hidden="true">إ</div>
      <p class="signin-wordmark">IMDAD</p>
      <p class="signin-subtitle">Organization · Community · Publications</p>
    </div>
    <section class="signin-card">
      <p class="signin-kicker">WELCOME</p>
      <h1 class="signin-title">Welcome to IMDAD</h1>
      <p class="signin-intro">Sign in to continue to your IMDAD space.</p>
      <form id="member-form" class="login signin-form" method="post" action="/login">
        <label class="field"><span>Member UID</span><input id="uid" name="username" autocomplete="username" placeholder="Enter your username" required></label>
        <label class="field"><span>Password</span><input name="password" type="password" autocomplete="current-password" placeholder="Enter your password" required></label>
        ${error ? `<p class="error" role="alert">${esc(error)}</p>` : ''}
        <button class="primary" type="submit">Sign in <span aria-hidden="true">→</span></button>
      </form>
      <p class="signin-alt">
        <a href="/join">Create a member account</a>
        <a href="/home">Continue as a visitor</a>
      </p>
    </section>
    <p class="signin-footer">IMDAD · Together in knowledge and creativity</p>
  </div>`;
  return layout({ title: 'Welcome to IMDAD', active: 'login', member: null, body });
}
function homePage(member) {
  const cards = [
    ['/books', 'Books', 'Read the class publications'],
    ['/committee', 'Committee', 'Office bearers']
  ];
  if (member) {
    cards.push(['/member', 'My details', 'UID, role and class']);
    cards.push(['/submissions', 'My writing', 'Submit your writing']);
  }
  const cardHtml = cards.map(([href, title, desc]) =>
    `<a class="card" href="${href}"><span class="t">${title}</span><span class="d">${desc}</span></a>`).join('');
  const greeting = member ? `Hello, ${esc(member.name || member.uid)}` : 'Imdad';
  const body = `
  <p class="eyebrow">Under SIASA</p>
  <h1 class="page-title">${greeting}</h1>
  <p class="lede">Imdad is an organization that brings members together through learning, creativity and community activities.</p>
  <p class="lede">We run programs for the class and publish our members&rsquo; writing as books and supplements, in Malayalam, Arabic, English and Urdu.</p>
  <p class="place">Wayanad · Kerala · India</p>
  <div class="cards">${cardHtml}</div>
  <p class="note" style="margin-top:26px">Instagram: <a href="https://www.instagram.com/imdad_organization" target="_blank" rel="noopener">@imdad_organization</a></p>`;
  return layout({ title: 'Home', active: 'home', member, body });
}

function booksPage(member) {
  const groups = new Map();
  for (const book of BOOKS) {
    const key = book.category || 'Other';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(book);
  }
  const sections = [...groups.entries()].map(([category, books]) => {
    const rows = books.map(book => {
      const meta = [book.kind, book.writer, book.year].filter(Boolean).join(' · ');
      const title = book.titleAr
        ? `<h3 class="book-title ar-title" lang="ar" dir="rtl">${esc(book.title)}</h3>`
        : `<h3 class="book-title">${esc(book.title)}</h3>`;
      const action = book.file
        ? `<a class="book-open" href="/read?id=${encodeURIComponent(book.id)}">Read</a>`
        : '<span class="book-open is-missing">PDF to be added</span>';
      return `<li class="book"><div>${title}<p class="book-meta">${meta || BLANK_DETAILS}</p></div>${action}</li>`;
    }).join('');
    return `<section class="book-group">
      <h2 class="group-title">${esc(category)}</h2>
      <ul class="books">${rows}</ul>
    </section>`;
  }).join('');
  const body = `
  <p class="sec-label"><span>01</span><h2>Books</h2></p>
  <p class="note">Every book opens here in the browser. No account needed to read.</p>
  ${sections}`;
  return layout({ title: 'Books', active: 'books', member, body });
}

function joinPage({ error = '', values = {} } = {}) {
  const body = `
  <p class="eyebrow">IMDAD MEMBER</p>
  <h1 class="page-title">Create a member account</h1>
  <p class="note">Use your college UID. The committee uses it to match your writing and marks.</p>
  <form class="login" method="post" action="/join">
    <label class="field"><span>Full name</span><input name="name" value="${esc(values.name || '')}" required></label>
    <label class="field"><span>UID</span><input name="uid" value="${esc(values.uid || '')}" placeholder="420117" required></label>
    <label class="field"><span>Password (at least 8 characters)</span><input name="password" type="password" required minlength="8"></label>
    <label class="field"><span>Confirm password</span><input name="confirm" type="password" required minlength="8"></label>
    ${error ? `<p class="error" role="alert">${esc(error)}</p>` : ''}
    <button class="primary" type="submit">Create account</button>
    <p class="note">Already a member? <a href="/login">Sign in</a>. Just looking? <a href="/home">Continue as a visitor</a>.</p>
  </form>`;
  return layout({ title: 'Create a member account', active: 'login', member: null, body });
}

function readPage(member, book) {
  if (!book) {
    return layout({
      title: 'Book', active: 'books', member,
      body: `<p style="margin:0 0 6px"><a href="/books">&#8592; Books</a></p>
             <h1 class="page-title">Book not found</h1>
             <p class="note">That link is not valid.</p>`
    });
  }
  const body = `
  <p style="margin:0 0 6px"><a href="/books">&#8592; Books</a></p>
  <h1 class="page-title">${esc(book.title)}</h1>
  <p class="note" id="status">${book.file ? 'Opening…' : 'The PDF for this book has not been added yet.'}</p>
  <p class="note" id="counter"></p>
  <div class="pdf-pages" id="pages" data-file="${book.file ? esc(book.file) : ''}"></div>
  ${book.file ? `<script type="module">
    import { openPdf } from '/reader.js';
    const box = document.getElementById('pages');
    openPdf(box.dataset.file, box, document.getElementById('status'), document.getElementById('counter'));
  </script>` : ''}`;
  return layout({ title: book.title, active: 'books', member, body });
}

function committeePage(member, committee = COMMITTEE) {
  const body = `
  <p class="sec-label"><span>02</span><h2>Committee</h2></p>
  ${committeeList(committee)}`;
  return layout({ title: 'Committee', active: 'committee', member, body });
}

function memberPage(member, { passwordStatus = '', passwordError = false } = {}) {
  const rows = [
    ['Name', member.name || ''], ['UID', member.uid || ''],
    ['Username', member.username || member.uid || ''], ['Role', member.role || ''],
    ['Class', member.klass || '']
  ].map(([role, value]) => `<li><span class="role">${role}</span>` +
    (value ? `<span class="who">${esc(value)}</span>` : `<span class="blank">${BLANK}</span>`) + '</li>').join('');
  const body = `
  <p class="eyebrow">IMDAD MEMBER</p>
  <h1 class="page-title">My details</h1>
  <ul class="roles">${rows}</ul>
  <h2 class="sec-label" style="margin-top:30px"><span>01</span><h2>Change password</h2></h2>
  <p class="note">Choose a new password that is difficult for others to guess.</p>
  <form class="login" method="post" action="/member/password">
    <label class="field"><span>Current password</span><input name="currentPassword" type="password" autocomplete="current-password" required></label>
    <label class="field"><span>New password</span><input name="newPassword" type="password" autocomplete="new-password" minlength="8" required></label>
    <label class="field"><span>Confirm new password</span><input name="confirmPassword" type="password" autocomplete="new-password" minlength="8" required></label>
    ${passwordStatus ? `<p class="${passwordError ? 'error' : 'note'}" role="status">${esc(passwordStatus)}</p>` : ''}
    <button class="primary" type="submit">Update password</button>
  </form>`;
  return layout({ title: 'My details', active: 'member', member, body });
}

function submissionsPage(member, { status = '', writings = [], configured = false } = {}) {
  const list = configured && writings.length
    ? `<ul class="writings">${writings.map(item =>
        `<li><div><strong>${esc(item.title)}</strong><span class="note"> · ${esc(item.lang || '')}</span></div></li>`).join('')}</ul>`
    : `<p class="note">${configured ? 'No writing submitted yet.'
        : 'Submissions are not stored on the server yet. Copy or download your writing and pass it to the committee.'}</p>`;
  const body = `
  <p class="eyebrow">IMDAD MEMBER</p>
  <h1 class="page-title">My writing</h1>
  <form class="login" method="post" action="/submissions" style="border-top:0;padding-top:0;margin-top:0">
    <label class="field"><span>Title</span><input name="title" required></label>
    <label class="field"><span>Language</span>
      <select name="lang"><option>Malayalam</option><option>Arabic</option><option>English</option><option>Urdu</option></select>
    </label>
    <label class="field"><span>Type</span>
      <select name="kind"><option>Story</option><option>Poem</option><option>Essay</option><option>Other</option></select>
    </label>
    <label class="field"><span>Writing</span><textarea name="body" required></textarea></label>
    <button class="primary" type="submit">Submit</button>
    ${status ? `<p class="note" role="status">${esc(status)}</p>` : ''}
  </form>
  <h2 class="sec-label" style="margin-top:30px"><span>01</span><h2>Submitted</h2></h2>
  ${list}`;
  return layout({ title: 'My writing', active: 'submissions', member, body });
}

module.exports = { BOOKS, esc, layout, loginPage, joinPage, homePage, booksPage, readPage, committeePage, memberPage, submissionsPage };
