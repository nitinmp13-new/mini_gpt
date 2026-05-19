import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "./auth.config";

// Edge-safe auth — uses authConfig (no DB adapter) so the postgres-js client
// never gets pulled into the Edge bundle.
const { auth } = NextAuth(authConfig);

const PUBLIC = new Set(["/", "/signin"]);

export default auth((req) => {
  const { pathname } = req.nextUrl;
  if (PUBLIC.has(pathname) || pathname.startsWith("/api/auth")) return;
  if (!req.auth) {
    const url = new URL("/signin", req.url);
    url.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(url);
  }
});

export const config = {
  matcher: ["/((?!_next|favicon.ico|.*\\..*).*)"],
};
