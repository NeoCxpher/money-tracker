import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { redirectFor } from '@/lib/auth/routes'

/** Refresh the session, then let the request through or send it where it belongs. */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request })
  const noCache: Record<string, string> = {}

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
          // Without these, a shared cache could hand one person's session to another.
          Object.assign(noCache, headers)
          Object.entries(noCache).forEach(([name, value]) => response.headers.set(name, value))
        },
      },
    },
  )

  // Keep this straight after createServerClient, or people can be signed out at random.
  const { data } = await supabase.auth.getClaims()

  const target = redirectFor(request.nextUrl.pathname, Boolean(data?.claims))
  if (!target) return response

  const url = request.nextUrl.clone()
  url.pathname = target
  url.search = ''
  const redirect = NextResponse.redirect(url)
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
  Object.entries(noCache).forEach(([name, value]) => redirect.headers.set(name, value))
  return redirect
}
