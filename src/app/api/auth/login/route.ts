import { createClient } from "@/lib/supabase/server";
import { loginSchema } from "@/lib/validation";
import { ok, fail, handleError } from "@/lib/api";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email, password } = loginSchema.parse(body);

    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    // Generic message avoids leaking whether an email exists.
    if (error) return fail("Invalid email or password", 401);

    return ok({ success: true });
  } catch (err) {
    return handleError(err);
  }
}
