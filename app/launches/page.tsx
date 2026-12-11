import type { Metadata } from "next";
import { LaunchesView } from "@/components/views/LaunchesView";

export const metadata: Metadata = { title: "Launches" };

export default function LaunchesPage() {
  return <LaunchesView />;
}
