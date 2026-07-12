import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth";
import { ok, fail, handleError } from "@/lib/api";

type Params = { params: Promise<{ id: string }> };

// POST /api/comments/:id/like  -> toggles like on a comment or reply
export async function POST(_req: Request, { params }: Params) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const user = await getAuthUser(supabase);
    if (!user) return fail("Unauthorized", 401);

    const { data, error } = await supabase.rpc("toggle_like", {
      p_type: "comment",
      p_id: id,
    });
    if (error) return fail(error.message, 400);

    const row = Array.isArray(data) ? data[0] : data;
    return ok({ liked: row.liked, like_count: row.like_count });
  } catch (err) {
    return handleError(err);
  }
}
