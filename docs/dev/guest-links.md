# Guest access through a document link

A page's public link can let people without an account comment, or comment and edit. The
owner sets the level in the share panel (`PUT /documents/:id/share/access`). The instance
switch `guests` in the sharing settings (god mode, off by default) allows any level above read.

## How it works

- The level is stored per link in `document_link_access`, keyed by the link token. A page that
  is shared again gets a new token and reads only.
- Routes under `/share/document/:token/documents/:id/...` (`modules/pro/guests`) need no session.
  The token is the credential. They are rate limited per link and visitor address.
- A guest is identified by a random key kept in the browser, sent as `x-guest-key`. Only its hash
  is stored, in `document_comment_guest`, with the name the guest gave. Only that browser edits
  its own comments.
- Edits use the same step routes as members, with a null user. A guest comment sends no
  notification and starts no agent run.
- Images in a page are rewritten to the link's media address on the way out and back to the
  stored address on save (`guests/assets.ts`).
- The web app wraps the page in `DocumentGuestProvider`. `useDocumentApi` then calls the link's
  routes instead of the project's.

## Known limitations

Each one is to be fixed.

- **`content` is not checked against the steps.** A save carries the markdown `content` next to
  the steps. The API stores `content` as sent, since it has no serializer to rebuild it from the
  document. A guest with edit access can store text there that the editor does not show, and
  search, the API and agents read it. Members can do the same.
- **Polling.** A page opened through a link has no revision-engine session, so it polls: the
  steps every 3 s, the comments and the page every 5 s, the level every 10 s. This does not use
  `useLiveRefresh`, which `apps/web/AGENTS.md` requires for a live screen.
- **Rate limit key.** The limit is per link and visitor address. Without a forwarded address all
  visitors share one budget. Set `CLIENT_IP_HEADER` behind a proxy.
- **Links to other pages in an edit session.** The links to other pages of the share are
  rewritten once, when the page opens. Loading the session content replaces them, so such a link
  can open the app's own address and ask for a sign-in. The same happens after a comment-level
  page is re-read.
- **Unnamed author in "for you".** `listDocumentThreadsForUser` does not read the guest name, so
  a guest's reply is shown without an author.
- **No notifications.** Nobody is told about a guest comment.
