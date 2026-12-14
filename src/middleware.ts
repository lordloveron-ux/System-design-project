import { NextResponse, type NextRequest } from "next/server";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function middleware(request: NextRequest) {
  if (
    request.nextUrl.pathname.startsWith("/api/") &&
    MUTATING_METHODS.has(request.method)
  ) {
    const secFetchSite = request.headers.get("sec-fetch-site");
    if (secFetchSite && secFetchSite === "cross-site") {
      return NextResponse.json(
        { error: "Cross-site request blocked (CSRF protection)." },
        { status: 403 }
      );
    }

    const origin = request.headers.get("origin");
    const host =
      request.headers.get("x-forwarded-host") || request.headers.get("host");

    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        if (originHost !== host) {
          return NextResponse.json(
            { error: "Origin mismatch (CSRF protection)." },
            { status: 403 }
          );
        }
      } catch {
        return NextResponse.json(
          { error: "Invalid Origin header." },
          { status: 403 }
        );
      }
    }
  }

  return NextResponse.next();
}

export default middleware;

export const config = {
  matcher: ["/api/:path*"],
};

