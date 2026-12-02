import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModulePageContainer } from "@/components/shared/module-page-container";
import { VerificationTable } from "@/features/verification/components/verification-table";

export const metadata: Metadata = { title: "Verification" };

export default function VerificationPage() {
  return (
    <ModulePageContainer
      title="Stock Verification"
      description="Verify physical stock counts against system records."
      actions={
        <Button asChild>
          <Link href="/verification/new">
            <Plus className="size-4" />
            New verification
          </Link>
        </Button>
      }
    >
      <VerificationTable />
    </ModulePageContainer>
  );
}

