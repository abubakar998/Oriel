import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth";
import { createPostSchema } from "@/lib/validation";
import { ok, fail, handleError } from "@/lib/api";
import {
  mapPostRow,
  encodeCursor,
  decodeCursor,
  type FeedRow,
} from "@/lib/mappers";
import type { Page, Post } from "@/lib/types";

const PAGE_SIZE = 10;
const BUCKET = process.env.NEXT_PUBLIC_SUPABASE_POST_BUCKET ?? "post-images";

// GET /api/posts?cursor=...  -> newest-first, keyset paginated feed
export async function GET(req: Request) {
  try {
    const supabase = await createClient();
    const user = await getAuthUser(supabase);
    if (!user) return fail("Unauthorized", 401);

    const url = new URL(req.url);
    const cursor = decodeCursor(url.searchParams.get("cursor"));

    const { data, error } = await supabase.rpc("get_feed", {
      p_limit: PAGE_SIZE,
      p_before: cursor?.before ?? null,
      p_before_id: cursor?.beforeId ?? null,
    });
    if (error) return fail(error.message, 400);

    const rows = (data ?? []) as FeedRow[];
    const items = rows.map((r) => mapPostRow(r, user.id));
    const nextCursor =
      rows.length === PAGE_SIZE
        ? encodeCursor(rows[rows.length - 1].created_at, rows[rows.length - 1].id)
        : null;

    const page: Page<Post> = { items, nextCursor };
    return ok(page);
  } catch (err) {
    return handleError(err);
  }
}

// POST /api/posts  -> create a post (text + optional image + visibility)
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { content, imagePath, visibility } = createPostSchema.parse(body);

    const supabase = await createClient();
    const user = await getAuthUser(supabase);
    if (!user) return fail("Unauthorized", 401);

    let image_url: string | null = null;
    if (imagePath) {
      // Guard: only accept a path inside the caller's own storage folder.
      if (!imagePath.startsWith(`${user.id}/`)) {
        return fail("Invalid image path", 400);
      }
      image_url = supabase.storage.from(BUCKET).getPublicUrl(imagePath)
        .data.publicUrl;
    }

    const { data: inserted, error } = await supabase
      .from("posts")
      .insert({ author_id: user.id, content, image_url, visibility })
      .select("id, created_at")
      .single();
    if (error || !inserted) return fail(error?.message ?? "Failed to post", 400);

    const meta = user.user_metadata ?? {};
    const post: Post = {
      id: inserted.id,
      author_id: user.id,
      content,
      image_url,
      visibility,
      like_count: 0,
      comment_count: 0,
      created_at: inserted.created_at,
      author: {
        id: user.id,
        first_name: meta.first_name ?? "",
        last_name: meta.last_name ?? "",
        avatar_url: meta.avatar_url ?? null,
      },
      viewer_liked: false,
      is_owner: true,
    };

    return ok(post, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}
