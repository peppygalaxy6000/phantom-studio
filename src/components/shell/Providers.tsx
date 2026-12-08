"use client";
import type { ReactNode } from "react";
import { ToastProvider } from "@/components/ui";
import { LiveProvider, StudioProvider } from "@/lib/client";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <LiveProvider>
        <StudioProvider>{children}</StudioProvider>
      </LiveProvider>
    </ToastProvider>
  );
}
