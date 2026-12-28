import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";
import { authEnabled } from "@/lib/auth-config";

// Everything is private unless listed here. New routes are protected by default.
const isPublic = createRouteMatcher([
  "/",
  "/onboarding(.*)", // shows its own sign-up prompt, so visitors can see the first step before creating an account
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/webhooks/(.*)", // verified by signature or shared secret inside each handler
  "/api/health",
]);

const withClerk = clerkMiddleware(async (auth, req) => {
  if (!isPublic(req)) await auth.protect();
});

export default function proxy(req: NextRequest, ...rest: [never]) {
  if (authEnabled) return (withClerk as (r: NextRequest, ...a: unknown[]) => unknown)(req, ...rest);
  // No Clerk keys: fine for local dev, never fine in production.
  if (process.env.NODE_ENV === "production" && !isPublic(req)) {
    return NextResponse.json({ error: "Sign-in isn't configured." }, { status: 503 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
