import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top,_var(--color-primary)/8%,_transparent_60%)]" />
      {children}
    </div>
  );
}

