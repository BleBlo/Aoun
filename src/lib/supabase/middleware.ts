import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Routes under these prefixes require a signed-in user.
const PROTECTED_PREFIXES = ["/app"];

// Refreshes the Supabase session on every request and guards protected routes.
// This runs in middleware so the auth cookie stays fresh for Server Components.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Do not run code between createServerClient and getUser, or sessions may be
  // dropped at random. getUser revalidates the token with the auth server.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some((p) => path.startsWith(p));

  // Send signed-out visitors away from protected pages, remembering where they
  // were headed so we can return them after sign in.
  if (!user && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  // Signed-in users have no reason to see the login page.
  if (user && path === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/app";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // First-time users finish a short onboarding before using the app. Password
  // recovery is exempt so reset links never bounce into onboarding.
  if (
    user &&
    path.startsWith("/app") &&
    path !== "/app/onboarding" &&
    path !== "/app/reset" &&
    !user.user_metadata?.onboarded
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/app/onboarding";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}
