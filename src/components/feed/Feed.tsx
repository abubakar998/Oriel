"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import PostComposer from "./PostComposer";
import PostCard from "./PostCard";
import type { AuthorSummary, Post } from "@/lib/types";

export default function Feed({
  user,
  initialPosts,
  initialCursor,
}: {
  user: AuthorSummary;
  initialPosts: Post[];
  initialCursor: string | null;
}) {
  const [posts, setPosts] = useState<Post[]>(initialPosts);
  const [cursor, setCursor] = useState<string | null>(initialCursor);
  const [loading, setLoading] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);

  const loadMore = useCallback(async () => {
    if (loading || !cursor) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/posts?cursor=${encodeURIComponent(cursor)}`);
      const d = await res.json();
      if (res.ok) {
        setPosts((cur) => [...cur, ...(d.items as Post[])]);
        setCursor(d.nextCursor);
      }
    } finally {
      setLoading(false);
    }
  }, [cursor, loading]);

  // Infinite scroll
  useEffect(() => {
    if (!cursor) return;
    const el = sentinel.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMore();
      },
      { rootMargin: "200px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [cursor, loadMore]);

  function handleCreated(post: Post) {
    setPosts((cur) => [post, ...cur]);
  }

  function handleDeleted(id: string) {
    setPosts((cur) => cur.filter((p) => p.id !== id));
  }

  return (
    <div className="_feed_inner_area">
      <PostComposer user={user} onCreated={handleCreated} />

      {posts.length === 0 && (
        <div className="_feed_inner_timeline_post_area _b_radious6 _padd_b24 _padd_t24 _mar_b16 _padd_r24 _padd_l24">
          <p className="_app_muted">
            No posts yet. Be the first to share something!
          </p>
        </div>
      )}

      {posts.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          user={user}
          onDeleted={handleDeleted}
        />
      ))}

      <div ref={sentinel} />
      {loading && (
        <p className="_app_muted" style={{ textAlign: "center", padding: 16 }}>
          Loading…
        </p>
      )}
      {!cursor && posts.length > 0 && (
        <p
          className="_app_muted"
          style={{ textAlign: "center", padding: 16 }}
        >
          You&apos;re all caught up.
        </p>
      )}
    </div>
  );
}
