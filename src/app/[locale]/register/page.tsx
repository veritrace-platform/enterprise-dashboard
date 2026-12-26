import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { RegisterForm } from "@/features/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth");
  return {
    title: `${t("registerTenant")} | VeriTrace`,
    description: t("metaDescription"),
  };
}

export default function RegisterPage() {
  return <RegisterForm />;
}
