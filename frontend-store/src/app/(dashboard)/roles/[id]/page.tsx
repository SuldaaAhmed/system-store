import type { Metadata } from "next";
import { RoleDetails } from "@/features/roles/components/role-details";

export const metadata: Metadata = {
  title: "RolesSingular details",
};

export default async function RoleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <RoleDetails id={id} />;
}
