import type { ReactNode } from "react";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { SyncNotice, WalletWatcher } from "@/components/layout/SyncNotice";
import { ConnectModal } from "@/components/wallet/ConnectModal";

export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <SyncNotice />
      <main className="flex-1">{children}</main>
      <Footer />
      <ConnectModal />
      <WalletWatcher />
    </div>
  );
}
