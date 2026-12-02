import { UserFormView } from "@/features/users";

export default async function EditUserPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <UserFormView mode="edit" userId={id} />;
}
