import { LocationFormView } from "@/features/locations";

export default async function EditLocationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <LocationFormView mode="edit" locationId={id} />;
}
