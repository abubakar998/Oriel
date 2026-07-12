import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Run on all paths except static assets and image files so the session is
     * kept fresh and protected routes are enforced.
     */
    "/((?!_next/static|_next/image|favicon.ico|assets/).*)",
  ],
};
