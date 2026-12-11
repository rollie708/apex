import type { Metadata } from "next";
import { CreateView } from "@/components/views/CreateView";

export const metadata: Metadata = { title: "Launch a token" };

export default function CreatePage() {
  return <CreateView />;
}
