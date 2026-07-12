import { createClient } from "@/lib/supabase/server";
import { registerSchema } from "@/lib/validation";
import { ok, fail, handleError } from "@/lib/api";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { firstName, lastName, email, password } = registerSchema.parse(body);

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { first_name: firstName, last_name: lastName },
      },
    });

    if (error) return fail(error.message, 400);

    // With email confirmation disabled, signUp establishes a session (cookies set
    // via the server client), so the user is logged in immediately.
    if (!data.session) {
      return ok({
        needsConfirmation: true,
        message:
          "Account created. Please check your email to confirm before logging in.",
      });
    }

    return ok({ user: { id: data.user?.id, email: data.user?.email } });
  } catch (err) {
    return handleError(err);
  }
}
