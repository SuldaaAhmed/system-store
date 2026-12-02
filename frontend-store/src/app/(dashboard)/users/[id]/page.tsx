import type { Metadata } from "next";
import { UserDetails } from "@/features/users/components/user-details";

export const metadata: Metadata = {
  title: "UsersSingular details",
};

export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <UserDetails id={id} />;
}
