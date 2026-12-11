import { TokenView } from "@/components/views/TokenView";

export default async function TokenPage({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  return <TokenView address={address} />;
}
