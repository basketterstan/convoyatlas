import { NextResponse, type NextRequest } from 'next/server'

// Auth wordt client-side afgehandeld via AuthContext + ProtectedLayout
// Middleware zorgt enkel voor basale route redirects
export function middleware(request: NextRequest) {
  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api).*)'],
}
