export { auth as middleware } from "@/lib/auth";

export const config = {
  // Runs in the Node.js runtime (not Edge) because auth.ts's Credentials
  // provider imports Prisma, which isn't Edge-compatible.
  runtime: "nodejs",
  // Protect everything except the login page, the NextAuth API routes, and
  // Next.js internals/static assets.
  matcher: ["/((?!login|api/auth|_next/static|_next/image|favicon.ico).*)"],
};
