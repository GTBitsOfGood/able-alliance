"use client";

import { SessionProvider } from "next-auth/react";
import RealtimeProvider from "@/components/RealtimeProvider";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider refetchOnWindowFocus={false} refetchInterval={5 * 60}>
      <RealtimeProvider>{children}</RealtimeProvider>
    </SessionProvider>
  );
}
