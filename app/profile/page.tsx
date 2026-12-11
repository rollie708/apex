import type { Metadata } from "next";
import { ProfileView } from "@/components/views/ProfileView";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return <ProfileView />;
}
