import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth";
import { ok, fail, handleError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

// DELETE /api/comments/:id  -> author only (RLS enforces). Cascades replies + likes.
export async function DELETE(_req: Request, { params }: Params) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const user = await getAuthUser(supabase);
    if (!user) return fail("Unauthorized", 401);

    const { data: comment } = await supabase
      .from("comments")
      .select("author_id")
      .eq("id", id)
      .single();
    if (!comment) return fail("Comment not found", 404);
    if (comment.author_id !== user.id) return fail("Forbidden", 403);

    const { error } = await supabase.from("comments").delete().eq("id", id);
    if (error) return fail(error.message, 400);

    return ok({ success: true });
  } catch (err) {
    return handleError(err);
  }
}
