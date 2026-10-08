import { StackServerApp } from "@stackframe/stack";

const projectId = process.env.NEXT_PUBLIC_STACK_PROJECT_ID;
const publishableClientKey = process.env.NEXT_PUBLIC_STACK_PUBLISHABLE_CLIENT_KEY;
const secretServerKey = process.env.STACK_SECRET_SERVER_KEY;

export const stackConfigured = Boolean(projectId && publishableClientKey && secretServerKey);

// A placeholder instance is never exposed to users: StackProvider and StackHandler
// are conditionally rendered only after real Vercel environment variables are set.
export const stackServerApp = new StackServerApp({
  projectId: projectId ?? "00000000-0000-4000-8000-000000000000",
  publishableClientKey: publishableClientKey ?? "stack-pk-not-configured",
  secretServerKey: secretServerKey ?? "stack-sk-not-configured",
  tokenStore: "nextjs-cookie",
});
