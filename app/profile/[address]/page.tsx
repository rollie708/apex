import { ProfileView } from "@/components/views/ProfileView";

export default async function PublicProfilePage({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  return <ProfileView address={address} />;
}
