// Server-rendered pages. Every route is its own page; the layout is shared.
const BOOKS = [
  { id: 'qaswat', title: 'قسوات', titleAr: true, kind: 'അറബി ചെറുകഥാ സമാഹാരം', writer: 'അബ്ദുല്ല മുഹൈമിൻ നിയാസ്', year: '', file: '' },
  { id: 'lahari-1', title: 'lahari 1', kind: '', writer: '', year: '', file: '' },
  { id: 'bashheeer', title: 'bashheeer', kind: '', writer: '', year: '', file: '' },
  { id: 'samashtha', title: 'SAMASTHA', kind: '', writer: '', year: '', file: '' },
  { id: 'misbu', title: 'misbu short story', kind: '', writer: '', year: '', file: '' },
  { id: 'mufli-urdu', title: 'mufli urdu', kind: '', writer: '', year: '', file: '' },
  { id: 'shall-we-speak', title: 'SHALL WE SPEAK', kind: '', writer: '', year: '', file: '' },
  { id: 'adnan-novel', title: 'adnan novel', kind: '', writer: '', year: '', file: '' }
];

const COMMITTEE = [
  ['കൺവീനർ', 'മുഹമ്മദ് നബീൽ'],
  ['ചെയർമാൻ', ''],
  ['ട്രഷറർ', ''],
  ['ചീഫ് എഡിറ്റർ', ''],
  ['അംഗം', ''],
  ['അംഗം', '']
];

const NAV = [
  ['/home', 'ഹോം', 'home'],
  ['/books', 'പുസ്തകങ്ങൾ', 'books'],
  ['/committee', 'കമ്മിറ്റി', 'committee']
];

const esc = (value) => String(value == null ? '' : value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function nav(active, member) {
  const items = NAV.map(([href, label, key]) =>
    `<a href="${href}"${key === active ? ' class="is-on"' : ''}>${label}</a>`).join('');
  const memberItems = member
    ? `<a href="/member"${active === 'member' ? ' class="is-on"' : ''}>എന്റെ വിവരങ്ങൾ</a>
       <a href="/submissions"${active === 'submissions' ? ' class="is-on"' : ''}>രചനകൾ</a>
       <form method="post" action="/logout" class="inline"><button type="submit">പുറത്ത്</button></form>`
    : `<a href="/login">പ്രവേശനം</a>`;
  return `<header class="bar"><div class="wrap"><div class="bar-in">
      <a class="brand" href="/home">ഇംദാദ് <span class="lat">/ IMDAD</span></a>
      <nav class="nav">${items}${memberItems}</nav>
    </div></div></header>`;
}

function layout({ title, active, member, body }) {
  return `<!DOCTYPE html>
<html lang="ml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · ഇംദാദ്</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%230D1420'/%3E%3Ctext x='16' y='23' font-family='serif' font-size='19' fill='%23FAFAF7' text-anchor='middle'%3E%D8%A5%3C/text%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Anek+Malayalam:wght@400;500;600;700&family=Amiri:wght@400;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/app.css">
</head>
<body>
${nav(active, member)}
<div class="wrap">
<main class="page">
${body}
</main>
</div>
<footer><div class="wrap"><div class="f">
  <span>ഇംദാദ് ഓർഗനൈസേഷൻ · സിയാസയുടെ കീഴിൽ</span><span>2026</span>
</div></div></footer>
</body>
</html>`;
}

function committeeList() {
  const rows = COMMITTEE.map(([role, name]) => `<li><span class="role">${role}</span>` +
    (name ? `<span class="who">${name}</span>` : '<span class="blank">ചേർക്കാനുണ്ട്</span>') + '</li>').join('');
  return `<ul class="roles">${rows}</ul>
  <p class="note" style="margin-top:16px">സിയാസ മാനുവൽ പ്രകാരം കുറഞ്ഞത് ആറ് അംഗങ്ങൾ. ബാക്കി പേരുകൾ ലഭ്യമാകുമ്പോൾ ചേർക്കും.</p>`;
}

function loginPage({ member = null, error = '' } = {}) {
  const body = `
  <p class="eyebrow"><span class="ml">സിയാസയുടെ കീഴിൽ</span> <b>· Under SIASA</b></p>
  <h1 class="hero-title">ഇംദാദ്</h1>
  <p class="ar" lang="ar" dir="rtl">إمداد</p>
  <p class="tagline">കലയും അറിവും ഒരുമിച്ചു വളരുന്ന ക്ലാസ് കൂട്ടായ്മ.</p>
  <p class="tagline-en">The class union of our class at the Islamic and arts college, Wayanad, Kerala.</p>

  <div class="gate-cards">
    <a class="gate-card" href="#member-form" onclick="document.getElementById('member-form').hidden=false;document.getElementById('uid').focus();return false;">
      <span class="gc-k">IMDAD MEMBER</span>
      <span class="gc-t">അംഗം</span>
      <span class="gc-d">UID ഉം പാസ്‌വേഡും നൽകി അകത്തേക്ക്</span>
    </a>
    <a class="gate-card" href="/home">
      <span class="gc-k">VISITOR</span>
      <span class="gc-t">സന്ദർശകൻ</span>
      <span class="gc-d">പുസ്തകങ്ങൾ വായിക്കാൻ നേരെ അകത്തേക്ക്</span>
    </a>
  </div>

  <form id="member-form" class="login" method="post" action="/login"${error ? '' : ' hidden'}>
    <label class="field"><span>UID</span><input id="uid" name="uid" autocomplete="username" required></label>
    <label class="field"><span>പാസ്‌വേഡ്</span><input name="password" type="password" autocomplete="current-password" required></label>
    ${error ? `<p class="error" role="alert">${esc(error)}</p>` : ''}
    <button class="primary" type="submit">അകത്തേക്ക്</button>
    <p class="note">അംഗങ്ങൾക്കുള്ള UID ഉം പാസ്‌വേഡും കമ്മിറ്റി നൽകും.</p>
  </form>`;
  return layout({ title: 'പ്രവേശനം', active: 'login', member, body });
}

function homePage(member) {
  const cards = [
    ['/books', 'പുസ്തകങ്ങൾ', 'ക്ലാസിന്റെ പ്രസിദ്ധീകരണങ്ങൾ വായിക്കുക'],
    ['/committee', 'കമ്മിറ്റി', 'ഭാരവാഹികൾ']
  ];
  if (member) {
    cards.push(['/member', 'എന്റെ വിവരങ്ങൾ', 'UID, നില, ക്ലാസ്']);
    cards.push(['/submissions', 'എന്റെ രചനകൾ', 'രചന സമർപ്പിക്കുക']);
  }
  const cardHtml = cards.map(([href, title, desc]) =>
    `<a class="card" href="${href}"><span class="t">${title}</span><span class="d">${desc}</span></a>`).join('');
  const greeting = member ? `ഹലോ, ${esc(member.name || member.uid)}` : 'ഇംദാദ്';
  const body = `
  <p class="eyebrow"><span class="ml">സിയാസയുടെ കീഴിൽ</span> <b>· Under SIASA</b></p>
  <h1 class="page-title">${greeting}</h1>
  <p class="lede">ഇംദാദ് ഓർഗനൈസേഷൻ ഞങ്ങളുടെ ക്ലാസിലെ വിദ്യാർഥി കൂട്ടായ്മയാണ്. കോളേജിലെ വിദ്യാർഥി സംഘടനയായ സിയാസയുടെ കീഴിലാണ് ഇത് പ്രവർത്തിക്കുന്നത്.</p>
  <p class="lede">ക്ലാസിലെ കൂട്ടുകാർക്കായി പരിപാടികൾ നടത്തുന്നു; അവരുടെ രചനകൾ പുസ്തകങ്ങളായും സപ്ലിമെന്റുകളായും പ്രസിദ്ധീകരിക്കുന്നു.</p>
  <p class="en">Imdad Organization is the class union of our class at the Islamic and arts college in Wayanad, Kerala, working under SIASA.</p>
  <p class="place">Wayanad · Kerala · India</p>
  <div class="cards">${cardHtml}</div>
  <p class="note" style="margin-top:26px">ഇൻസ്റ്റാഗ്രാം: <a href="https://www.instagram.com/imdad_organization" target="_blank" rel="noopener">@imdad_organization</a></p>`;
  return layout({ title: 'ഹോം', active: 'home', member, body });
}

function booksPage(member) {
  const rows = BOOKS.map(book => {
    const meta = [book.kind, book.writer, book.year].filter(Boolean).join(' · ');
    const title = book.titleAr
      ? `<h3 class="book-title ar-title" lang="ar" dir="rtl">${esc(book.title)}</h3>`
      : `<h3 class="book-title">${esc(book.title)}</h3>`;
    const action = book.file
      ? `<a class="book-open" href="/read?id=${encodeURIComponent(book.id)}">വായിക്കുക</a>`
      : '<span class="book-open is-missing">PDF ചേർക്കാനുണ്ട്</span>';
    return `<li class="book"><div>${title}<p class="book-meta">${meta || 'വിവരങ്ങൾ ചേർക്കാനുണ്ട്'}</p></div>${action}</li>`;
  }).join('');
  const body = `
  <p class="sec-label"><span>01</span><h2>പുസ്തകങ്ങൾ</h2></p>
  <ul class="books">${rows}</ul>
  <p class="note" style="margin-top:18px">പുസ്തകങ്ങളുടെ PDF കമ്മിറ്റി ചേർത്താൽ ഇവിടെ തന്നെ വായിക്കാം.</p>`;
  return layout({ title: 'പുസ്തകങ്ങൾ', active: 'books', member, body });
}

function readPage(member, book) {
  if (!book) {
    return layout({
      title: 'പുസ്തകം', active: 'books', member,
      body: `<p style="margin:0 0 6px"><a href="/books">&#8592; പുസ്തകങ്ങൾ</a></p>
             <h1 class="page-title">പുസ്തകം കണ്ടെത്തിയില്ല</h1>
             <p class="note">ഈ ലിങ്ക് ശരിയല്ല.</p>`
    });
  }
  const body = `
  <p style="margin:0 0 6px"><a href="/books">&#8592; പുസ്തകങ്ങൾ</a></p>
  <h1 class="page-title">${esc(book.title)}</h1>
  <p class="note" id="status">${book.file ? '' : 'ഈ പുസ്തകത്തിന്റെ PDF ഇതുവരെ ചേർത്തിട്ടില്ല.'}</p>
  <p class="note" id="counter"></p>
  <div class="pdf-pages" id="pages" data-file="${book.file ? esc(book.file) : ''}"></div>
  ${book.file ? `<script type="module">
    import { openPdf } from '/assets/reader.js';
    const box = document.getElementById('pages');
    openPdf(box.dataset.file, box, document.getElementById('status'), document.getElementById('counter'));
  </script>` : ''}`;
  return layout({ title: book.title, active: 'books', member, body });
}

function committeePage(member) {
  const body = `
  <p class="sec-label"><span>02</span><h2>കമ്മിറ്റി</h2></p>
  ${committeeList()}`;
  return layout({ title: 'കമ്മിറ്റി', active: 'committee', member, body });
}

function memberPage(member) {
  const rows = [
    ['പേര്', member.name || ''],
    ['UID', member.uid || ''],
    ['നില', member.role || ''],
    ['ക്ലാസ്', member.klass || '']
  ].map(([role, value]) => `<li><span class="role">${role}</span>` +
    (value ? `<span class="who">${esc(value)}</span>` : '<span class="blank">ചേർക്കാനുണ്ട്</span>') + '</li>').join('');
  const body = `
  <p class="eyebrow">IMDAD MEMBER</p>
  <h1 class="page-title">എന്റെ വിവരങ്ങൾ</h1>
  <ul class="roles">${rows}</ul>
  <p class="note" style="margin-top:16px">അംഗ വിവരങ്ങൾ കമ്മിറ്റി പൂർത്തിയാക്കും.</p>`;
  return layout({ title: 'എന്റെ വിവരങ്ങൾ', active: 'member', member, body });
}

function submissionsPage(member, { status = '', writings = [], configured = false } = {}) {
  const list = configured && writings.length
    ? `<ul class="writings">${writings.map(item =>
        `<li><div><strong>${esc(item.title)}</strong><span class="note"> · ${esc(item.lang || '')}</span></div></li>`).join('')}</ul>`
    : `<p class="note">${configured ? 'ഇതുവരെ ഒരു രചനയും സമർപ്പിച്ചിട്ടില്ല.'
        : 'സമർപ്പണങ്ങൾ സർവറിൽ സൂക്ഷിക്കാൻ ഇപ്പോൾ സ്റ്റോറേജ് ഘടിപ്പിച്ചിട്ടില്ല. എഴുതി പകർത്തിയോ ഡൗൺലോഡ് ചെയ്തോ കമ്മിറ്റിക്ക് നൽകാം.'}</p>`;
  const body = `
  <p class="eyebrow">IMDAD MEMBER</p>
  <h1 class="page-title">എന്റെ രചനകൾ</h1>
  <form class="login" method="post" action="/submissions" style="border-top:0;padding-top:0;margin-top:0">
    <label class="field"><span>തലക്കെട്ട്</span><input name="title" required></label>
    <label class="field"><span>ഭാഷ</span>
      <select name="lang"><option>മലയാളം</option><option>അറബി</option><option>ഇംഗ്ലീഷ്</option><option>ഉർദു</option></select>
    </label>
    <label class="field"><span>വിഭാഗം</span>
      <select name="kind"><option>കഥ</option><option>കവിത</option><option>ലേഖനം</option><option>മറ്റ്</option></select>
    </label>
    <label class="field"><span>രചന</span><textarea name="body" required></textarea></label>
    <button class="primary" type="submit">സമർപ്പിക്കുക</button>
    ${status ? `<p class="note" role="status">${esc(status)}</p>` : ''}
  </form>
  <h2 class="sec-label" style="margin-top:30px"><span>01</span><h2>സമർപ്പിച്ചവ</h2></h2>
  ${list}`;
  return layout({ title: 'എന്റെ രചനകൾ', active: 'submissions', member, body });
}

module.exports = { BOOKS, loginPage, homePage, booksPage, readPage, committeePage, memberPage, submissionsPage };
