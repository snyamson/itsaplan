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
- Edits use the same step routes as members, with a null user. A save's `content` is not taken
  from the guest: the API writes the page's Markdown from the validated document
  (`documents/markdown-export.ts`), so search, the API and agents read what the editor shows.
- A guest comment starts no agent run and parses no mentions. It adds a `commented` inbox note,
  with the guest's name, for the page's owner and author and for the members who wrote in the
  thread. A person with an unread note of that kind on the page is not told again for ten
  minutes. The email and the chat messages do not quote the comment.
- Images in a page are rewritten to the link's media address on the way out and back to the
  stored address on save (`guests/assets.ts`).
- The web app wraps the page in `DocumentGuestProvider`. `useDocumentApi` then calls the link's
  routes instead of the project's.
- Live updates use `useLiveRefresh` like any other screen. The page is wrapped in a
  `SyncProvider` that reads change markers from `GET /share/document/:token/documents/:id/rev`
  every 3 seconds instead of the session route. The marker moves with the link level, the page,
  its editing session and its comments; the comments, the level, the page and the editing
  session are read again only when it moves. A stopped link reads as `gone`, which moves the
  marker once, and the page then finds the link is unavailable.
- A file attached to a page (the `file` block) is a Docs upload. A guest sees it through the
  link's media address like an image and may download it. A guest cannot upload.

## Known limitations

- **Updates are polled.** There is no push channel, so a change reaches a guest within about
  3 seconds. The poll reads one small marker; the rest is read only when it moves.
- **Rate limit key.** The limit is per link and visitor address. Without a forwarded address all
  visitors share one budget. Set `CLIENT_IP_HEADER` behind a proxy.
- **Markdown written for a guest save is plain.** It follows the page's structure but leaves out
  live blocks (databases, block embeds) and the table of contents. The next member save writes
  the page's own Markdown again.
