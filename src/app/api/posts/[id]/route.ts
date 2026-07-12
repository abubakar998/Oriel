import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth";
import { ok, fail, handleError } from "@/lib/api";

const BUCKET = process.env.NEXT_PUBLIC_SUPABASE_POST_BUCKET ?? "post-images";

type Params = { params: Promise<{ id: string }> };

// DELETE /api/posts/:id  -> author only (RLS also enforces). Cascades comments/likes.
export async function DELETE(_req: Request, { params }: Params) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const user = await getAuthUser(supabase);
    if (!user) return fail("Unauthorized", 401);

    const { data: post } = await supabase
      .from("posts")
      .select("author_id, image_url")
      .eq("id", id)
      .single();
    if (!post) return fail("Post not found", 404);
    if (post.author_id !== user.id) return fail("Forbidden", 403);

    const { error } = await supabase.from("posts").delete().eq("id", id);
    if (error) return fail(error.message, 400);

    // Best-effort image cleanup (failure here must not fail the request).
    if (post.image_url) {
      const marker = `/${BUCKET}/`;
      const idx = post.image_url.indexOf(marker);
      if (idx !== -1) {
        const path = post.image_url.slice(idx + marker.length);
        await supabase.storage.from(BUCKET).remove([path]);
      }
    }

    return ok({ success: true });
  } catch (err) {
    return handleError(err);
  }
}
