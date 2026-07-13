import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth";
import { mapPostRow, encodeCursor, type FeedRow } from "@/lib/mappers";
import Navbar from "@/components/feed/Navbar";
import Feed from "@/components/feed/Feed";
import type { AuthorSummary } from "@/lib/types";

export const metadata = { title: "Feed — Oriel" };
const PAGE_SIZE = 10;

export default async function FeedPage() {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);
  if (!user) redirect("/login");

  // Load the viewer's profile (for the composer/nav avatar + name).
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, first_name, last_name, avatar_url")
    .eq("id", user.id)
    .single();

  const meta = user.user_metadata ?? {};
  const viewer: AuthorSummary = profile ?? {
    id: user.id,
    first_name: meta.first_name ?? "",
    last_name: meta.last_name ?? "",
    avatar_url: meta.avatar_url ?? null,
  };

  // SSR the first page of the feed for a fast first paint.
  const { data } = await supabase.rpc("get_feed", {
    p_limit: PAGE_SIZE,
    p_before: null,
    p_before_id: null,
  });
  const rows = (data ?? []) as FeedRow[];
  const initialPosts = rows.map((r) => mapPostRow(r, user.id));
  const initialCursor =
    rows.length === PAGE_SIZE
      ? encodeCursor(rows[rows.length - 1].created_at, rows[rows.length - 1].id)
      : null;

  return (
    <div className="_layout _layout_main_wrapper">
      <div className="_main_layout">
        <Navbar user={viewer} />
        <div className="container _custom_container">
          <div className="_layout_inner_wrap">
            <div className="row justify-content-center">
              <div className="col-xl-8 col-lg-10 col-md-12">
                {/* The shell is fixed-height: _main_layout and _layout_inner_wrap
                    both clip. _layout_middle_wrap is the design's scroll box. */}
                <div className="_layout_middle_wrap">
                  <Feed
                    user={viewer}
                    initialPosts={initialPosts}
                    initialCursor={initialCursor}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
