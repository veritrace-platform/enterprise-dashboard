import { LotDetailView } from "@/features/lots";

export default async function LotDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <LotDetailView lotId={id} />;
}
