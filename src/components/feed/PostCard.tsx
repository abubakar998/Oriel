"use client";

import { useState } from "react";
import Avatar from "./Avatar";
import CommentBox from "./CommentBox";
import CommentItem from "./CommentItem";
import LikersModal from "./LikersModal";
import { fullName, timeAgo } from "./utils";
import type { AuthorSummary, Comment, Post } from "@/lib/types";

/** Immutably update a comment (searching one level of replies too). */
function updateInTree(
  list: Comment[],
  id: string,
  fn: (c: Comment) => Comment,
): Comment[] {
  return list.map((c) => {
    if (c.id === id) return fn(c);
    if (c.replies?.length) {
      return { ...c, replies: updateInTree(c.replies, id, fn) };
    }
    return c;
  });
}

/** Remove a comment/reply; returns the new tree and how many nodes were removed. */
function removeFromTree(
  list: Comment[],
  id: string,
): { list: Comment[]; removed: number } {
  let removed = 0;
  const next: Comment[] = [];
  for (const c of list) {
    if (c.id === id) {
      removed += 1 + (c.replies?.length ?? 0);
      continue;
    }
    if (c.replies?.length) {
      const r = removeFromTree(c.replies, id);
      removed += r.removed;
      next.push({ ...c, replies: r.list });
    } else {
      next.push(c);
    }
  }
  return { list: next, removed };
}

type LikersTarget = { title: string; endpoint: string };

export default function PostCard({
  post,
  user,
  onDeleted,
}: {
  post: Post;
  user: AuthorSummary;
  onDeleted: (id: string) => void;
}) {
  const [liked, setLiked] = useState(post.viewer_liked);
  const [likeCount, setLikeCount] = useState(post.like_count);
  const [commentCount, setCommentCount] = useState(post.comment_count);

  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [loadingComments, setLoadingComments] = useState(false);

  const [menuOpen, setMenuOpen] = useState(false);
  const [likers, setLikers] = useState<LikersTarget | null>(null);

  async function toggleLike() {
    // Optimistic
    const prev = { liked, likeCount };
    setLiked(!liked);
    setLikeCount((c) => c + (liked ? -1 : 1));
    const res = await fetch(`/api/posts/${post.id}/like`, { method: "POST" });
    if (res.ok) {
      const d = await res.json();
      setLiked(d.liked);
      setLikeCount(d.like_count);
    } else {
      setLiked(prev.liked);
      setLikeCount(prev.likeCount);
    }
  }

  async function openComments() {
    const next = !showComments;
    setShowComments(next);
    if (next && comments === null) {
      setLoadingComments(true);
      try {
        const res = await fetch(`/api/posts/${post.id}/comments`);
        const d = await res.json();
        setComments(d.comments ?? []);
      } finally {
        setLoadingComments(false);
      }
    }
  }

  async function addComment(text: string) {
    const res = await fetch(`/api/posts/${post.id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: text }),
    });
    if (!res.ok) return;
    const created = (await res.json()) as Comment;
    setComments((cur) => [...(cur ?? []), created]);
    setCommentCount((c) => c + 1);
  }

  async function addReply(parentId: string, text: string) {
    const res = await fetch(`/api/posts/${post.id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: text, parentCommentId: parentId }),
    });
    if (!res.ok) return;
    const created = (await res.json()) as Comment;
    setComments((cur) =>
      updateInTree(cur ?? [], parentId, (c) => ({
        ...c,
        replies: [...(c.replies ?? []), created],
      })),
    );
    setCommentCount((c) => c + 1);
  }

  async function toggleCommentLike(commentId: string) {
    setComments((cur) =>
      updateInTree(cur ?? [], commentId, (c) => ({
        ...c,
        viewer_liked: !c.viewer_liked,
        like_count: c.like_count + (c.viewer_liked ? -1 : 1),
      })),
    );
    const res = await fetch(`/api/comments/${commentId}/like`, {
      method: "POST",
    });
    if (res.ok) {
      const d = await res.json();
      setComments((cur) =>
        updateInTree(cur ?? [], commentId, (c) => ({
          ...c,
          viewer_liked: d.liked,
          like_count: d.like_count,
        })),
      );
    }
  }

  async function deleteComment(commentId: string) {
    const res = await fetch(`/api/comments/${commentId}`, { method: "DELETE" });
    if (!res.ok) return;
    setComments((cur) => {
      const r = removeFromTree(cur ?? [], commentId);
      setCommentCount((c) => Math.max(0, c - r.removed));
      return r.list;
    });
  }

  async function deletePost() {
    if (!confirm("Delete this post?")) return;
    const res = await fetch(`/api/posts/${post.id}`, { method: "DELETE" });
    if (res.ok) onDeleted(post.id);
  }

  return (
    <div className="_feed_inner_timeline_post_area _b_radious6 _padd_b24 _padd_t24 _mar_b16">
      <div className="_feed_inner_timeline_content _padd_r24 _padd_l24">
        <div className="_feed_inner_timeline_post_top">
          <div className="_feed_inner_timeline_post_box">
            <div className="_feed_inner_timeline_post_box_image">
              <Avatar author={post.author} className="_post_img" size={44} />
            </div>
            <div className="_feed_inner_timeline_post_box_txt">
              <h4 className="_feed_inner_timeline_post_box_title">
                {fullName(post.author)}
              </h4>
              <p className="_feed_inner_timeline_post_box_para">
                <span suppressHydrationWarning>{timeAgo(post.created_at)}</span> ·{" "}
                <span>{post.visibility === "private" ? "🔒 Private" : "🌐 Public"}</span>
              </p>
            </div>
          </div>

          {post.is_owner && (
            <div
              className="_feed_inner_timeline_post_box_dropdown"
              style={{ position: "relative" }}
            >
              <button
                className="_feed_timeline_post_dropdown_link"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label="Post options"
                style={{ background: "none", border: "none", cursor: "pointer" }}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="4"
                  height="17"
                  fill="none"
                  viewBox="0 0 4 17"
                >
                  <circle cx="2" cy="2" r="2" fill="#C4C4C4" />
                  <circle cx="2" cy="8" r="2" fill="#C4C4C4" />
                  <circle cx="2" cy="15" r="2" fill="#C4C4C4" />
                </svg>
              </button>
              {menuOpen && (
                <div
                  className="_feed_timeline_dropdown _timeline_dropdown"
                  style={{ display: "block", position: "absolute", right: 0, zIndex: 900 }}
                >
                  <ul className="_feed_timeline_dropdown_list">
                    <li className="_feed_timeline_dropdown_item">
                      <button
                        className="_feed_timeline_dropdown_link"
                        onClick={deletePost}
                        style={{
                          background: "none",
                          border: "none",
                          cursor: "pointer",
                        }}
                      >
                        Delete Post
                      </button>
                    </li>
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {post.content && (
          <h4 className="_feed_inner_timeline_post_title">{post.content}</h4>
        )}
        {post.image_url && (
          <div className="_feed_inner_timeline_image">
            <img src={post.image_url} alt="" className="_time_img" />
          </div>
        )}
      </div>

      {/* Reaction summary */}
      <div className="_feed_inner_timeline_total_reacts _padd_r24 _padd_l24 _mar_b26">
        {/* Not _feed_inner_timeline_total_reacts_para: the design makes that a
            32px circle for the "+12" bubble over stacked avatars, so a text count
            gets clipped inside it. Use the same text style as the comment count. */}
        <div className="_feed_inner_timeline_total_reacts_image">
          <p className="_feed_inner_timeline_total_reacts_para1" style={{ margin: 0 }}>
            {likeCount > 0 ? (
              <button
                type="button"
                onClick={() =>
                  setLikers({
                    title: "Liked by",
                    endpoint: `/api/posts/${post.id}/likers`,
                  })
                }
                style={{ background: "none", border: "none", cursor: "pointer" }}
              >
                <span>{likeCount}</span> Like{likeCount === 1 ? "" : "s"}
              </button>
            ) : (
              <span className="_app_muted">Be the first to like</span>
            )}
          </p>
        </div>
        <div className="_feed_inner_timeline_total_reacts_txt">
          <p className="_feed_inner_timeline_total_reacts_para1">
            <button
              type="button"
              onClick={openComments}
              style={{ background: "none", border: "none", cursor: "pointer" }}
            >
              <span>{commentCount}</span> Comment{commentCount === 1 ? "" : "s"}
            </button>
          </p>
        </div>
      </div>

      {/* Action bar */}
      <div className="_feed_inner_timeline_reaction">
        <button
          className={`_feed_inner_timeline_reaction_emoji _feed_reaction ${
            liked ? "_feed_reaction_active" : ""
          }`}
          onClick={toggleLike}
        >
          <span className="_feed_inner_timeline_reaction_link">
            <span>👍 {liked ? "Liked" : "Like"}</span>
          </span>
        </button>
        <button
          className="_feed_inner_timeline_reaction_comment _feed_reaction"
          onClick={openComments}
        >
          <span className="_feed_inner_timeline_reaction_link">
            <span>💬 Comment</span>
          </span>
        </button>
        <button className="_feed_inner_timeline_reaction_share _feed_reaction">
          <span className="_feed_inner_timeline_reaction_link">
            <span>↗ Share</span>
          </span>
        </button>
      </div>

      {/* Comments */}
      <div className="_feed_inner_timeline_cooment_area">
        <CommentBox user={user} onSubmit={addComment} />
      </div>

      {showComments && (
        <div className="_timline_comment_main">
          {loadingComments && <p className="_app_muted _padd_l24">Loading comments…</p>}
          {!loadingComments && comments && comments.length === 0 && (
            <p className="_app_muted _padd_l24">No comments yet.</p>
          )}
          {comments?.map((c) => (
            <CommentItem
              key={c.id}
              comment={c}
              user={user}
              onToggleLike={toggleCommentLike}
              onReply={addReply}
              onDelete={deleteComment}
              onShowLikers={(commentId) =>
                setLikers({
                  title: "Liked by",
                  endpoint: `/api/comments/${commentId}/likers`,
                })
              }
            />
          ))}
        </div>
      )}

      {likers && (
        <LikersModal
          title={likers.title}
          endpoint={likers.endpoint}
          onClose={() => setLikers(null)}
        />
      )}
    </div>
  );
}
