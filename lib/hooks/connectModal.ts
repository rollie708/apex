"use client";

import { useSyncExternalStore } from "react";

/** Open state of the sign-in modal, shared by every "Connect wallet" button. */
let open = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

export function openConnectModal() {
  open = true;
  emit();
}

export function closeConnectModal() {
  open = false;
  emit();
}

export function useConnectModalOpen() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => open,
    () => false,
  );
}
