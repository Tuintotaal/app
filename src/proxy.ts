import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Poortwachter: draait vóór elke pagina.
// Houdt de inlogsessie actueel en stuurt wie niet is ingelogd naar /login.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // Controleert de sessie bij Supabase (en ververst hem zo nodig).
  const { data } = await supabase.auth.getClaims();
  const ingelogd = Boolean(data?.claims);
  const opLoginPagina = request.nextUrl.pathname.startsWith("/login");

  if (!ingelogd && !opLoginPagina) {
    return doorsturen(request, "/login", response);
  }
  if (ingelogd && opLoginPagina) {
    return doorsturen(request, "/", response);
  }

  return response;
}

// Stuurt door naar een andere pagina en neemt eventueel ververste inlogcookies mee.
function doorsturen(request: NextRequest, pad: string, response: NextResponse) {
  const url = request.nextUrl.clone();
  url.pathname = pad;
  url.search = "";
  const doorsturing = NextResponse.redirect(url);
  response.cookies.getAll().forEach((cookie) => doorsturing.cookies.set(cookie));
  return doorsturing;
}

export const config = {
  // Niet controleren voor bestanden die altijd bereikbaar moeten zijn
  // (opmaak, plaatjes, iconen, manifest en service worker).
  matcher: [
    "/((?!_next/static|_next/image|manifest.webmanifest|sw.js|icon|apple-icon|logo.png|.*\\.(?:png|jpg|jpeg|svg|ico|webp)$).*)",
  ],
};
