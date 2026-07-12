import type { Post, Comment, Visibility } from "@/lib/types";

/** Raw row shape returned by the get_feed() RPC. */
export interface FeedRow {
  id: string;
  author_id: string;
  content: string;
  image_url: string | null;
  visibility: Visibility;
  like_count: number;
  comment_count: number;
  created_at: string;
  author_first: string;
  author_last: string;
  author_avatar: string | null;
  viewer_liked: boolean;
}

export function mapPostRow(r: FeedRow, viewerId: string | null): Post {
  return {
    id: r.id,
    author_id: r.author_id,
    content: r.content,
    image_url: r.image_url,
    visibility: r.visibility,
    like_count: r.like_count,
    comment_count: r.comment_count,
    created_at: r.created_at,
    author: {
      id: r.author_id,
      first_name: r.author_first,
      last_name: r.author_last,
      avatar_url: r.author_avatar,
    },
    viewer_liked: r.viewer_liked,
    is_owner: r.author_id === viewerId,
  };
}

/** Raw row shape returned by the get_post_comments() RPC. */
export interface CommentRow {
  id: string;
  post_id: string;
  parent_comment_id: string | null;
  author_id: string;
  content: string;
  like_count: number;
  created_at: string;
  author_first: string;
  author_last: string;
  author_avatar: string | null;
  viewer_liked: boolean;
}

/**
 * Flattens comment rows (ordered oldest-first) into a two-level tree:
 * top-level comments each carrying their replies.
 */
export function nestComments(
  rows: CommentRow[],
  viewerId: string | null,
): Comment[] {
  const byId = new Map<string, Comment>();
  const roots: Comment[] = [];

  for (const r of rows) {
    byId.set(r.id, {
      id: r.id,
      post_id: r.post_id,
      parent_comment_id: r.parent_comment_id,
      author_id: r.author_id,
      content: r.content,
      like_count: r.like_count,
      created_at: r.created_at,
      author: {
        id: r.author_id,
        first_name: r.author_first,
        last_name: r.author_last,
        avatar_url: r.author_avatar,
      },
      viewer_liked: r.viewer_liked,
      is_owner: r.author_id === viewerId,
      replies: [],
    });
  }

  for (const c of byId.values()) {
    if (c.parent_comment_id && byId.has(c.parent_comment_id)) {
      byId.get(c.parent_comment_id)!.replies!.push(c);
    } else {
      roots.push(c);
    }
  }

  return roots;
}

/** Opaque keyset cursor: created_at + id, so paging is stable. */
export function encodeCursor(createdAt: string, id: string): string {
  return Buffer.from(`${createdAt}__${id}`).toString("base64url");
}

export function decodeCursor(
  cursor: string | null,
): { before: string; beforeId: string } | null {
  if (!cursor) return null;
  try {
    const [before, beforeId] = Buffer.from(cursor, "base64url")
      .toString("utf8")
      .split("__");
    if (!before || !beforeId) return null;
    return { before, beforeId };
  } catch {
    return null;
  }
}
