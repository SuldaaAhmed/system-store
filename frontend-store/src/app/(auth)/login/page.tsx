import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/features/auth/components/login-form";
import { PageLoader } from "@/components/shared/page-loader";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to System Store",
};

export default function LoginPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading sign in..." />}>
      <LoginForm />
    </Suspense>
  );
}