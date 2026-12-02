import { ProductFormView } from "@/features/products";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProductFormView mode="edit" productId={id} />;
}
