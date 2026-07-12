import { randomUUID } from "crypto";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth";
import { signedUploadSchema } from "@/lib/validation";
import { ok, fail, handleError } from "@/lib/api";

const BUCKET = process.env.NEXT_PUBLIC_SUPABASE_POST_BUCKET ?? "post-images";

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

// POST /api/uploads/signed-url -> returns a one-time signed URL so the client can
// upload the image directly to Storage (keeps large files off the API route).
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { contentType } = signedUploadSchema.parse(body);

    const supabase = await createClient();
    const user = await getAuthUser(supabase);
    if (!user) return fail("Unauthorized", 401);

    // Path is namespaced under the user's id; Storage RLS enforces this too.
    const path = `${user.id}/${randomUUID()}.${EXT[contentType]}`;

    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUploadUrl(path);
    if (error || !data) return fail(error?.message ?? "Upload init failed", 400);

    return ok({ path: data.path, token: data.token, bucket: BUCKET });
  } catch (err) {
    return handleError(err);
  }
}
