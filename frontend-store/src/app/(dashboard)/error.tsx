"use client";

import { ErrorState } from "@/components/shared/error-state";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorState
      title="This page could not be loaded"
      message={error.message || "An unexpected error occurred while loading this page."}
      onRetry={reset}
    />
  );
}

