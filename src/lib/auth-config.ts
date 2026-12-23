/** True when Clerk keys are present. Without them, local dev uses the demo workspace and production refuses private routes. */
export const authEnabled = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);
