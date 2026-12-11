import type { Metadata } from "next";
import { ArenaView } from "@/components/views/ArenaView";

export const metadata: Metadata = { title: "Arena" };

export default function ArenaPage() {
  return <ArenaView />;
}
