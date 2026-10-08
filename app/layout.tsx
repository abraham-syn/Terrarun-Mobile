import type { Metadata } from "next";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import { StackProvider } from "@stackframe/stack";
import { stackConfigured, stackServerApp } from "@/stack";
import "./globals.css";

export const metadata: Metadata = {
  title: "TerraRun | Claim your city, one run at a time",
  description: "A territory-running game built for safe, social movement.",
  applicationName: "TerraRun",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const content = stackConfigured ? <StackProvider app={stackServerApp}>{children}</StackProvider> : children;
  return (
    <html lang="en">
      <body><ServiceWorkerRegister />{content}</body>
    </html>
  );
}
