"use client";

import { useState } from "react";
import Avatar from "./Avatar";
import CommentBox from "./CommentBox";
import { fullName, timeAgo } from "./utils";
import type { AuthorSummary, Comment } from "@/lib/types";

export default function CommentItem({
  comment,
  user,
  isReply = false,
  onToggleLike,
  onReply,
  onDelete,
  onShowLikers,
}: {
  comment: Comment;
  user: AuthorSummary;
  isReply?: boolean;
  onToggleLike: (commentId: string) => void;
  onReply: (parentId: string, text: string) => Promise<void>;
  onDelete: (commentId: string) => void;
  onShowLikers: (commentId: string) => void;
}) {
  const [showReply, setShowReply] = useState(false);

  return (
    <div className="_comment_main" style={isReply ? { marginLeft: 44 } : undefined}>
      <div className="_comment_image">
        <Avatar author={comment.author} className="_comment_img1" size={36} />
      </div>
      <div className="_comment_area" style={{ flex: 1 }}>
        <div className="_comment_details">
          <div className="_comment_details_top">
            <div className="_comment_name">
              <h4 className="_comment_name_title">{fullName(comment.author)}</h4>
            </div>
          </div>
          <div className="_comment_status">
            <p className="_comment_status_text">
              <span>{comment.content}</span>
            </p>
          </div>

          <div className="_comment_reply">
            <div className="_comment_reply_num">
              <ul className="_comment_reply_list">
                <li>
                  <button
                    type="button"
                    onClick={() => onToggleLike(comment.id)}
                    style={{
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      padding: 0,
                      fontWeight: comment.viewer_liked ? 700 : 400,
                      color: comment.viewer_liked ? "#377dff" : undefined,
                    }}
                  >
                    <span>{comment.viewer_liked ? "Liked" : "Like"}.</span>
                  </button>
                </li>
                {!isReply && (
                  <li>
                    <button
                      type="button"
                      onClick={() => setShowReply((s) => !s)}
                      style={{
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      <span>Reply.</span>
                    </button>
                  </li>
                )}
                {comment.is_owner && (
                  <li>
                    <button
                      type="button"
                      onClick={() => onDelete(comment.id)}
                      style={{
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      <span>Delete.</span>
                    </button>
                  </li>
                )}
                <li>
                  <span className="_time_link" suppressHydrationWarning>
                    {timeAgo(comment.created_at)}
                  </span>
                </li>
                {comment.like_count > 0 && (
                  <li>
                    <button
                      type="button"
                      onClick={() => onShowLikers(comment.id)}
                      style={{
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 3,
                        }}
                      >
                        <svg
                          aria-hidden="true"
                          xmlns="http://www.w3.org/2000/svg"
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
                        </svg>
                        {comment.like_count}
                      </span>
                    </button>
                  </li>
                )}
              </ul>
            </div>
          </div>
        </div>

        {/* Replies (one level) */}
        {comment.replies?.map((reply) => (
          <CommentItem
            key={reply.id}
            comment={reply}
            user={user}
            isReply
            onToggleLike={onToggleLike}
            onReply={onReply}
            onDelete={onDelete}
            onShowLikers={onShowLikers}
          />
        ))}

        {showReply && (
          <div style={{ marginLeft: 44, marginTop: 8 }}>
            <CommentBox
              user={user}
              placeholder={`Reply to ${fullName(comment.author)}`}
              autoFocus
              onSubmit={async (text) => {
                await onReply(comment.id, text);
                setShowReply(false);
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
