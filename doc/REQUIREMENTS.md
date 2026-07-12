# Project Requirements

> Source: Assessment brief. Saved for reference before planning. Do not change the
> provided design — the reference HTML/CSS pages live in [doc/reference/](reference/)
> (`login.html`, `registration.html`, `feed.html`).

## Task Overview

Convert three provided HTML/CSS pages (**Login**, **Register**, **Feed**) into a
**React.js or Next.js** application, using any backend and any database of choice.

- Frontend **must** be React.js or Next.js.
- Build the listed features only. Improvements are allowed if time permits.
- **Stick to the provided design.** Do not change or use any alternative design.

## Features to Develop

### 1. Authentication & Authorization

- Secure authentication system (session-based or JWT-based) with proper authorization.
- Registration includes: **first name, last name, email, password**.
- No "forgot password" or similar extras — keep it simple.
- Users can sign up and log in to access the feed page.

### 2. Feed Page

Protected route — accessible only to logged-in users.

- All users can see posts from all other users.
- Posts displayed most recent first.
- Most design elements can be ignored — focus on core functionality.

**Required functionality:**

- Create posts with **text and image**.
- Show posts newest first.
- Display **like/unlike** state correctly.
- Implement **comments, replies**, and their like/unlike system.
- Show **who has liked** a post, comment, or reply.
- Support **private and public** posts:
  - **Private:** visible only to the author.
  - **Public:** visible to everyone.

## Things to Consider

- Follow best practices for development, security, and performance.
- Use standard database design and modeling practices.
- Design the system assuming **millions of posts and reads**.
- **Security and UX are top priorities.**

## Deliverables

- GitHub repository link for code review.
- Video walkthrough uploaded to YouTube (unlisted/private) — share link, demo thoroughly.
- (Recommended) Deploy to a live server and provide the live URL.
- Brief documentation describing what was built and key decisions made.
