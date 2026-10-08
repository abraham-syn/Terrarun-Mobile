import { StackHandler } from "@stackframe/stack";
import { stackConfigured, stackServerApp } from "@/stack";

export default function AuthHandler() {
  if (!stackConfigured) {
    return <main style={{ padding: 32 }}>OAuth has not been configured yet. Set the Stack Auth environment variables in Vercel.</main>;
  }
  return <StackHandler fullPage app={stackServerApp} />;
}
