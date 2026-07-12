# Design & Engineering Decisions

## Stack

- **Next.js (App Router) + TypeScript** — required frontend; App Router gives us SSR for the
  first feed paint plus co‑located API Route Handlers, so one deployable app contains both UI
  and backend.
- **Supabase** for Postgres + Auth + Storage — the data is relational and join‑heavy (users →
  posts → comments → replies, plus polymorphic likes and "who liked" lists), which is a poor
  fit for a document DB. Supabase gives managed Postgres, JWT auth, and object storage without
  rebuilding those primitives, so effort goes into the feed logic and UX (the brief's stated
  priorities).
- **API routes call Supabase server‑side** (not client‑direct). This keeps a real, reviewable
  backend layer — input validation, authorization, query shaping — while Row Level Security
  acts as an always‑on second line of defense.

## Security

- Sessions are JWTs in **httpOnly cookies** (`@supabase/ssr`), not localStorage, so tokens are
  not reachable from JS.
- `getUser()` (which revalidates the token) is used for authorization, never the unverified
  `getSession()`.
- **Row Level Security on every table** mirrors the app rules: public posts are readable by
  all, private posts only by their author; users can only write/delete their own rows; likes on
  invisible content can't be read or created. Even a bug in an API route can't leak private data.
- Login returns a **generic** "invalid email or password" to avoid user enumeration.
- Image uploads are validated (type + size), namespaced under the uploader's id, and Storage
  RLS enforces that a user can only write to their own folder.

## Data modeling

- **Polymorphic `likes`** (`likeable_type` + `likeable_id`) with a unique constraint prevents
  double‑likes and covers posts, comments and replies with one table. Replies are just comments
  with a `parent_comment_id`, so comment likes automatically cover replies.
- **Denormalized `like_count` / `comment_count`** kept correct by triggers — reads never pay for
  aggregate `count(*)`.
- **A trigger enforces single‑level replies** (comment → reply), matching the brief and keeping
  queries and UI simple.

## Performance / scale ("millions of posts and reads")

- **Keyset (cursor) pagination** on `(created_at desc, id desc)` — constant‑time paging that
  stays correct as new posts arrive, unlike `OFFSET`.
- A **partial index** on public posts speeds up the dominant public‑feed query.
- **RPC functions** compute the viewer's like state and author join in a single round trip, and
  the first feed page is **server‑rendered** for fast first paint; the client then infinite‑scrolls.
- Likes/comments update **optimistically** in the UI, then reconcile with the server response.

## Deviations from the static design

- The registration mock only had Email / Password / Repeat Password. The brief requires **first
  and last name**, so those inputs were added using the same design classes; "Repeat Password"
  is used as confirm‑password.
- Purely decorative elements from the mock (Google sign‑in, Share/Video/Event/Article,
  notifications, friends, stories, chat) are kept visually but not wired, per the brief's
  guidance to focus on core feed functionality.
- **The wordmark was replaced.** "BuddyScript" is the name of the purchased HTML template the
  mock came from, not a product name, so shipping it would have branded the app after someone
  else's asset. The app is called **Oriel** — an oriel is the bay window that projects from a
  wall so you can sit in it and watch the street, which is what a feed is. Layout, type scale,
  and the design's brand blue (`#1890FF`) are unchanged; only the logo art and title differ.

## Naming / branding

- The logo is an inline SVG component (`src/components/brand/Logo.tsx`) rather than
  `<img src="logo.svg">`. An SVG loaded through `<img>` renders in an isolated document that
  never sees the page's Poppins face, so the wordmark would have silently fallen back to Arial.
  Inlining lets it inherit the design's typography. `public/assets/images/logo.svg` is kept in
  sync as a standalone asset (with `textLength` pinning the wordmark width so a missing Poppins
  cannot overflow the viewBox), and `logo-copy.svg` is the mark‑only favicon.


DB_PASS=h6!SrzXPbpcKBCq
