import type { Metadata } from "next";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import "./globals.css";
import "./night-run.css";

export const metadata: Metadata = {
  title: "TerraRun | Claim your city, one run at a time",
  description: "A territory-running game built for safe, social movement.",
  applicationName: "TerraRun",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <ServiceWorkerRegister />{children}
      </body>
    </html>
  );
}
