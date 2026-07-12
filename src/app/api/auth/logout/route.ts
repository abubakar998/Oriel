import { createClient } from "@/lib/supabase/server";
import { ok, handleError } from "@/lib/api";

export async function POST() {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
    return ok({ success: true });
  } catch (err) {
    return handleError(err);
  }
}
