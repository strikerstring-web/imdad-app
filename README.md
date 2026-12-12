# ഇംദാദ് ഓർഗനൈസേഷൻ — Imdad Organization site

Server-rendered site for Imdad, the class union under SIASA at the Islamic and
arts college, Wayanad, Kerala. Malayalam first, English where it helps.

- `server.js` — Node server (no dependencies): routes, member login, static files
- `pages.js` — one template per page, shared layout, book catalogue
- `assets/app.css` — the design register (flat, one accent colour, strong display type)
- `assets/reader.js` — in-browser PDF reader on pdf.js
- `books/` — the book PDFs the reader loads

## Pages

`/login` (IMDAD MEMBER or VISITOR) · `/home` · `/books` · `/read?id=...` ·
`/committee` · `/member` (member only) · `/submissions` (member only)

## Login

Passwords are checked on the server and the member list never reaches the
browser. Members come from the `MEMBERS_JSON` environment variable:

```json
[{"uid":"420117","name":"...","role":"അംഗം","klass":"D1","hash":"<sha256 of uid:password>"}]
```

The session is an HttpOnly, Secure, SameSite=Lax cookie signed with
`SESSION_SECRET`. Rotate that secret to sign everyone out.

Hash for a new member (uid `420117`, password `example`):

```bash
node -e "console.log(require('crypto').createHash('sha256').update('420117:example').digest('hex'))"
```

## Adding a book

Put the PDF in `books/` and set `file: 'books/name.pdf'` on the entry in
`BOOKS` in `pages.js`. Empty fields render as marked blanks.

## Submissions

The form posts to the server, but nothing is stored yet: there is no database
wired in, and the page says so. A small Postgres (Render's own free tier) is
the next step; the route already validates and rejects empty submissions.

## Deploy on Render

Web service from this repository, runtime Node, build command `npm install`,
start command `npm start`. Environment variables: `MEMBERS_JSON`,
`SESSION_SECRET`. Free instances sleep when idle, so the first request after a
quiet spell can take the better part of a minute.
