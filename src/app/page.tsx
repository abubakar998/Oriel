import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/auth";

export default async function Home() {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);
  redirect(user ? "/feed" : "/login");
}
