export type Visibility = "public" | "private";
export type LikeableType = "post" | "comment";

export interface Profile {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  avatar_url: string | null;
  created_at: string;
}

/** Minimal author info embedded in posts/comments for display. */
export interface AuthorSummary {
  id: string;
  first_name: string;
  last_name: string;
  avatar_url: string | null;
}

export interface Post {
  id: string;
  author_id: string;
  content: string;
  image_url: string | null;
  visibility: Visibility;
  like_count: number;
  comment_count: number;
  created_at: string;
  author: AuthorSummary;
  /** Whether the current viewer has liked this post. */
  viewer_liked: boolean;
  /** True when the viewer is the author (controls edit/delete UI). */
  is_owner: boolean;
}

export interface Comment {
  id: string;
  post_id: string;
  parent_comment_id: string | null;
  author_id: string;
  content: string;
  like_count: number;
  created_at: string;
  author: AuthorSummary;
  viewer_liked: boolean;
  is_owner: boolean;
  /** Replies to this comment (only populated for top-level comments). */
  replies?: Comment[];
}

export interface Liker {
  id: string;
  first_name: string;
  last_name: string;
  avatar_url: string | null;
}

/** Cursor-paginated list response. */
export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}
