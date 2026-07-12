import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth";
import { ok, fail, handleError } from "@/lib/api";
import type { Liker } from "@/lib/types";

type Params = { params: Promise<{ id: string }> };

// GET /api/posts/:id/likers  -> users who liked this post (visible content only)
export async function GET(_req: Request, { params }: Params) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const user = await getAuthUser(supabase);
    if (!user) return fail("Unauthorized", 401);

    const { data, error } = await supabase.rpc("get_likers", {
      p_type: "post",
      p_id: id,
    });
    if (error) return fail(error.message, 400);

    return ok({ likers: (data ?? []) as Liker[] });
  } catch (err) {
    return handleError(err);
  }
}
