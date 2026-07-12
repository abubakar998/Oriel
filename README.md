# Oriel — Social Feed (Next.js + Supabase)

A social feed application built from the provided **Login**, **Register** and **Feed**
designs. Users register and log in, then access a protected feed where they can create
text + image posts (public or private), like/unlike posts, comment, reply, like
comments and replies, and see who liked any post/comment/reply.

- **Frontend:** Next.js 16 (App Router) + TypeScript, reusing the provided design CSS as‑is.
- **Backend:** Next.js Route Handlers (`/api/*`) that call Supabase **server‑side**.
- **Data / Auth / Storage:** Supabase (Postgres + Auth + Storage).
- **Security:** app‑level authorization **and** Postgres Row Level Security (defense in depth).

> The original static design lives in [`doc/reference/`](doc/reference/) and the assessment
> brief in [`doc/REQUIREMENTS.md`](doc/REQUIREMENTS.md).

---

## Features

| Requirement | Status |
| --- | --- |
| Register (first name, last name, email, password) | ✅ |
| JWT session auth (Supabase Auth, httpOnly cookies) | ✅ |
| Protected `/feed` route | ✅ (Next middleware) |
| Everyone sees everyone's posts, newest first | ✅ (keyset pagination) |
| Create posts with text + image | ✅ (image via signed upload to Storage) |
| Like / unlike posts with correct state | ✅ (optimistic + server‑confirmed) |
| Comments, replies, and their like/unlike | ✅ (2‑level threads) |
| Show who liked a post/comment/reply | ✅ ("Liked by" modal) |
| Public vs private posts | ✅ (enforced in API **and** RLS) |

---

## Getting started

### 1. Create a Supabase project
Create a project at [supabase.com](https://supabase.com) and note **Project URL**,
**anon public key**, and **service_role key** (Project Settings → API).

### 2. Run the database migration
Open the Supabase **SQL Editor** and run the contents of
[`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql). This creates all
tables, indexes, triggers, RPC functions, RLS policies, and the `post-images` storage bucket.

### 3. Disable email confirmation (for the demo)
Authentication → Providers → Email → turn **"Confirm email" off**, so sign‑up logs the user
in immediately. (Leave it on in real production and handle the confirmation flow.)

### 4. Configure environment
```bash
cp .env.local.example .env.local
```
Fill in:
```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=... # sb_publishable_... — safe to ship to the browser
SUPABASE_SERVICE_ROLE_KEY=...            # server-only, used by the seed script
NEXT_PUBLIC_SUPABASE_POST_BUCKET=post-images
```

### 5. Install & run
```bash
npm install
npm run dev          # http://localhost:3000
```

### 6. (Optional) Seed demo data
```bash
npm run seed         # creates demo users, posts, comments, replies, likes
```
Demo logins are printed at the end (all use password `Password123!`).

---

## Architecture

```
Browser (React, provided design CSS)
        │  fetch()
        ▼
Next.js Route Handlers  /api/*        ← input validation (zod) + authorization
        │  supabase-js (user session cookie via @supabase/ssr)
        ▼
Supabase Postgres  ← Row Level Security enforces the same rules (defense in depth)
Supabase Storage   ← post images (direct client upload via signed URL)
```

- **Auth:** Supabase Auth (email/password). Sessions are JWTs stored in **httpOnly cookies**
  through `@supabase/ssr`. `src/middleware.ts` refreshes the session on every request and
  **protects `/feed`** (and keeps logged‑in users out of `/login` and `/register`).
- **Every DB access goes through our own API routes** bound to the user's session, so
  authorization is explicit and reviewable — while RLS is a second, always‑on safety net.
- **Images** are uploaded straight from the browser to Storage using a short‑lived
  **signed upload URL** minted by `/api/uploads/signed-url`. This keeps large files off the
  serverless API body and scales cleanly. Files are namespaced under `{userId}/…` and Storage
  RLS enforces that a user can only write to their own folder.

### Data model (`supabase/migrations/0001_init.sql`)

- **profiles** — mirrors `auth.users`; auto‑created on signup by a trigger that reads the
  first/last name from the signup metadata.
- **posts** — `content`, `image_url`, `visibility ('public'|'private')`, denormalized
  `like_count` / `comment_count`, `created_at`.
- **comments** — `post_id`, `parent_comment_id` (non‑null = a reply). A trigger enforces a
  **single level** of replies.
- **likes** — polymorphic: `(user_id, likeable_type ('post'|'comment'), likeable_id)` with a
  **unique constraint** to prevent double‑likes. Comment likes cover replies (replies are comments).

### Designed for scale (millions of posts / reads)

- **Keyset pagination** over an index on `(created_at desc, id desc)` — no `OFFSET`, stable
  under inserts. A partial index accelerates the common public‑feed scan.
- **Denormalized counts** maintained by triggers, so hot reads never run `count(*)`.
- **Set‑based RPC functions** (`get_feed`, `get_post_comments`, `get_likers`, `toggle_like`)
  compute the viewer's like state in a single round trip.

---

## API reference

| Method & path | Purpose |
| --- | --- |
| `POST /api/auth/register` | Create account (first/last/email/password) |
| `POST /api/auth/login` | Log in |
| `POST /api/auth/logout` | Log out |
| `GET /api/posts?cursor=` | Feed page (newest‑first, keyset) |
| `POST /api/posts` | Create post (text + optional image + visibility) |
| `DELETE /api/posts/:id` | Delete own post |
| `POST /api/posts/:id/like` | Toggle post like |
| `GET /api/posts/:id/likers` | Who liked the post |
| `GET/POST /api/posts/:id/comments` | List / create comment or reply |
| `DELETE /api/comments/:id` | Delete own comment |
| `POST /api/comments/:id/like` | Toggle comment/reply like |
| `GET /api/comments/:id/likers` | Who liked the comment/reply |
| `POST /api/uploads/signed-url` | Signed URL for direct image upload |

---

## Deployment (Vercel + Supabase)

1. Push this repo to GitHub.
2. Import it into **Vercel**.
3. Add the same env vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_POST_BUCKET`) in Vercel project settings.
4. In Supabase, add your Vercel URL under Authentication → URL Configuration.
5. Deploy.

---

## Notes & decisions

- **Design fidelity:** the provided CSS and markup are reused as‑is (same class names). The
  registration design only had Email / Password / Repeat Password, but the brief requires
  **first and last name**, so those two inputs were added in the same style and "Repeat
  Password" is treated as confirm‑password.
- **Out of scope (per brief):** forgot‑password, Google sign‑in (decorative button kept),
  Share/Video/Event/Article, notifications/friends/stories/chat. Surrounding chrome is kept
  minimal so the focus stays on the feed.
- **Possible hardening:** serve private‑post images via signed URLs instead of a public
  bucket; rate‑limit write endpoints; add full‑text search.

See [`doc/DECISIONS.md`](doc/DECISIONS.md) for a longer rationale.
