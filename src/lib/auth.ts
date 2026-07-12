import type { SupabaseClient, User } from "@supabase/supabase-js";

/**
 * Returns the verified signed-in user, or null. Uses getUser() which revalidates
 * the JWT with Supabase (never trust getSession() for authorization decisions).
 */
export async function getAuthUser(
  supabase: SupabaseClient,
): Promise<User | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}
