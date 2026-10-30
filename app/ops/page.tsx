import type { Metadata } from "next";
import { OpsConsole } from "@/components/ops-console";

export const metadata: Metadata = {
  title: "TerraRun | Review desk",
  robots: { index: false, follow: false },
};

export default function OpsPage() {
  return <OpsConsole />;
}
