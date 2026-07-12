import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth";
import { createCommentSchema } from "@/lib/validation";
import { ok, fail, handleError } from "@/lib/api";
import { nestComments, type CommentRow } from "@/lib/mappers";
import type { Comment } from "@/lib/types";

type Params = { params: Promise<{ id: string }> };

// GET /api/posts/:id/comments  -> all comments + replies for the post (nested)
export async function GET(_req: Request, { params }: Params) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const user = await getAuthUser(supabase);
    if (!user) return fail("Unauthorized", 401);

    const { data, error } = await supabase.rpc("get_post_comments", {
      p_post_id: id,
    });
    if (error) return fail(error.message, 400);

    const comments = nestComments((data ?? []) as CommentRow[], user.id);
    return ok({ comments });
  } catch (err) {
    return handleError(err);
  }
}

// POST /api/posts/:id/comments  -> create a comment or a reply (parentCommentId)
export async function POST(req: Request, { params }: Params) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { content, parentCommentId } = createCommentSchema.parse(body);

    const supabase = await createClient();
    const user = await getAuthUser(supabase);
    if (!user) return fail("Unauthorized", 401);

    const { data: inserted, error } = await supabase
      .from("comments")
      .insert({
        post_id: id,
        parent_comment_id: parentCommentId ?? null,
        author_id: user.id,
        content,
      })
      .select("id, post_id, parent_comment_id, author_id, content, like_count, created_at")
      .single();
    if (error || !inserted) {
      return fail(error?.message ?? "Failed to comment", 400);
    }

    const meta = user.user_metadata ?? {};
    const comment: Comment = {
      id: inserted.id,
      post_id: inserted.post_id,
      parent_comment_id: inserted.parent_comment_id,
      author_id: user.id,
      content: inserted.content,
      like_count: 0,
      created_at: inserted.created_at,
      author: {
        id: user.id,
        first_name: meta.first_name ?? "",
        last_name: meta.last_name ?? "",
        avatar_url: meta.avatar_url ?? null,
      },
      viewer_liked: false,
      is_owner: true,
      replies: [],
    };

    return ok(comment, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}
