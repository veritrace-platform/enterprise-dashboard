"use client";

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Package,
  QrCode,
  Shield,
  Thermometer,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { useSession } from "@/components/app-shell";
import { ProblemBanner } from "@/components/problem-banner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link, useRouter } from "@/i18n/navigation";
import { type ApiProblem, isApiError } from "@/lib/api/errors";
import { mapProblemFieldErrors } from "@/lib/api/form-errors";
import { canManageProducts } from "@/lib/auth/permission";
import {
  formatGtin14,
  padGtinTo14,
  validateGtin14,
} from "@/lib/gs1/check-digit";
import { cn } from "@/lib/utils";
import { formatTemperature } from "@/utils/format";
import {
  useCreateProductMutation,
  useProductDetailQuery,
  useUpdateProductMutation,
} from "../queries";
import { parseShelfLifeQ10 } from "../shelf-life";

const DEFAULT_Q10 = 3;

export function ProductFormView({
  mode,
  productId,
}: {
  mode: "create" | "edit";
  productId?: string;
}) {
  const { user } = useSession();
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("products");
  const tApp = useTranslations("app");
  const tErrors = useTranslations("errors");
  const tPerm = useTranslations("permissions");
  const baseId = useId();

  const allowed = canManageProducts(user);
  const detailQuery = useProductDetailQuery(
    productId ?? "",
    allowed && mode === "edit" && Boolean(productId),
  );
  const createMutation = useCreateProductMutation();
  const updateMutation = useUpdateProductMutation(productId ?? "");

  const [gtin, setGtin] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [minTemp, setMinTemp] = useState("2");
  const [maxTemp, setMaxTemp] = useState("8");
  const [q10, setQ10] = useState(String(DEFAULT_Q10));
  const [isActive, setIsActive] = useState(true);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState(false);

  const product = detailQuery.data;

  useEffect(() => {
    if (mode === "edit" && product) {
      setGtin(product.gtin);
      setName(product.name);
      setDescription(product.description ?? "");
      setMinTemp(String(product.min_temp_celsius));
      setMaxTemp(String(product.max_temp_celsius));
      setQ10(String(product.shelf_life_q10));
      setIsActive(product.is_active);
    }
  }, [mode, product]);

  if (!allowed) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-6 text-xs font-bold text-amber-900">
        <Shield className="size-5 text-amber-600" />
        <span>{tPerm("operationalRoleRequired")}</span>
      </div>
    );
  }

  if (mode === "edit" && detailQuery.isLoading) {
    return <div className="h-80 animate-pulse rounded-2xl bg-slate-100" />;
  }

  if (mode === "edit" && detailQuery.error) {
    return (
      <div className="space-y-4">
        <Link
          href="/catalog/products"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="size-3.5" />
          {t("backToList")}
        </Link>
        <ProblemBanner
          problem={
            isApiError(detailQuery.error) ? detailQuery.error.problem : null
          }
        />
      </div>
    );
  }

  const gcp = user?.tenant.gs1_company_prefix ?? "8930001";
  const normalizedGtin = padGtinTo14(gtin.replace(/\D/g, ""));
  const liveGtinCheck =
    normalizedGtin.length > 0 ? validateGtin14(normalizedGtin, gcp) : null;

  const parsedMin = Number(minTemp);
  const parsedMax = Number(maxTemp);
  const isTempValid =
    minTemp.trim() !== "" &&
    maxTemp.trim() !== "" &&
    !Number.isNaN(parsedMin) &&
    !Number.isNaN(parsedMax) &&
    parsedMin < parsedMax;

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setProblem(null);
    setFieldErrors({});
    setSavedNotice(false);

    const nextErrors: Record<string, string> = {};
    if (mode === "create") {
      if (!normalizedGtin) {
        nextErrors.gtin = tErrors("field.REQUIRED");
      } else {
        const gtinResult = validateGtin14(normalizedGtin, gcp);
        if (!gtinResult.valid) {
          nextErrors.gtin = tErrors(`field.${gtinResult.code}`);
        }
      }
    }

    if (!name.trim()) {
      nextErrors.name = tErrors("field.REQUIRED");
    }
    if (minTemp.trim() === "" || Number.isNaN(parsedMin)) {
      nextErrors.min_temp_celsius = tErrors("field.REQUIRED");
    }
    if (maxTemp.trim() === "" || Number.isNaN(parsedMax)) {
      nextErrors.max_temp_celsius = tErrors("field.REQUIRED");
    }
    if (
      !Number.isNaN(parsedMin) &&
      !Number.isNaN(parsedMax) &&
      parsedMin >= parsedMax
    ) {
      nextErrors.max_temp_celsius = t("form.tempOrderError");
    }

    const parsedQ10 = parseShelfLifeQ10(q10);
    if (parsedQ10 === null) {
      nextErrors.shelf_life_q10 = t("form.q10Error");
    }

    if (parsedQ10 === null || Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    try {
      if (mode === "create") {
        const created = await createMutation.mutateAsync({
          gtin: normalizedGtin,
          name: name.trim(),
          description: description.trim() ? description.trim() : null,
          min_temp_celsius: Number(parsedMin.toFixed(2)),
          max_temp_celsius: Number(parsedMax.toFixed(2)),
          shelf_life_q10: parsedQ10,
        });
        router.push(`/catalog/products/${created.id}`);
      } else if (productId) {
        await updateMutation.mutateAsync({
          name: name.trim(),
          description: description.trim() ? description.trim() : null,
          min_temp_celsius: Number(parsedMin.toFixed(2)),
          max_temp_celsius: Number(parsedMax.toFixed(2)),
          shelf_life_q10: parsedQ10,
          is_active: isActive,
        });
        setSavedNotice(true);
      }
    } catch (error) {
      if (isApiError(error)) {
        setProblem(error.problem);
        setFieldErrors(mapProblemFieldErrors(error.problem, tErrors));
      }
    }
  }

  return (
    <section className="space-y-5 pb-10">
      <header>
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
          <Link href="/catalog/products" className="hover:text-slate-700">
            {t("breadcrumb")}
          </Link>
          <span>›</span>
          <span className="text-[#2563EB]">
            {mode === "create" ? t("form.createTitle") : t("form.editTitle")}
          </span>
        </div>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
          {mode === "create" ? t("form.createTitle") : t("form.editTitle")}
        </h1>
        <p className="mt-0.5 text-sm font-medium text-slate-500">
          {mode === "create"
            ? t("form.createSubtitle")
            : t("form.editSubtitle")}
        </p>
      </header>

      <ProblemBanner problem={problem} />

      {savedNotice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-bold text-emerald-900"
        >
          <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
          <span>{t("form.savedSuccess")}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        <div className="space-y-5 lg:col-span-7">
          {/* Card 1: GTIN & Metadata */}
          <fieldset className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                <Package className="size-4" />
              </span>
              <legend className="text-sm font-extrabold text-slate-900">
                {t("form.identitySection")}
              </legend>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`${baseId}-gtin`}
                className="text-xs font-bold text-slate-700"
              >
                {t("form.gtin")} <span className="text-rose-600">*</span>
              </label>
              <Input
                id={`${baseId}-gtin`}
                inputMode="numeric"
                value={gtin}
                onChange={(e) =>
                  setGtin(e.target.value.replace(/\D/g, "").slice(0, 14))
                }
                disabled={mode === "edit"}
                placeholder={`0${gcp}000018`}
                className="h-10 rounded-xl font-mono text-xs font-bold"
                aria-invalid={Boolean(fieldErrors.gtin)}
              />
              {mode === "create" && liveGtinCheck && !liveGtinCheck.valid && (
                <p className="text-xs font-semibold text-amber-700">
                  {tErrors(`field.${liveGtinCheck.code}`)}
                </p>
              )}
              {mode === "create" && liveGtinCheck?.valid && (
                <p className="text-xs font-bold text-emerald-700">
                  {t("form.gtinValid", { gtin: liveGtinCheck.normalized })}
                </p>
              )}
              {fieldErrors.gtin && (
                <p className="text-xs font-semibold text-rose-600">
                  {fieldErrors.gtin}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`${baseId}-name`}
                className="text-xs font-bold text-slate-700"
              >
                {t("form.name")} <span className="text-rose-600">*</span>
              </label>
              <Input
                id={`${baseId}-name`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 rounded-xl text-xs font-semibold"
                aria-invalid={Boolean(fieldErrors.name)}
              />
              {fieldErrors.name && (
                <p className="text-xs font-semibold text-rose-600">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`${baseId}-desc`}
                className="text-xs font-bold text-slate-700"
              >
                {t("form.description")}
              </label>
              <Input
                id={`${baseId}-desc`}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="h-10 rounded-xl text-xs font-medium"
                aria-invalid={Boolean(fieldErrors.description)}
              />
              {fieldErrors.description && (
                <p className="text-xs font-semibold text-rose-600">
                  {fieldErrors.description}
                </p>
              )}
            </div>
          </fieldset>

          {/* Card 2: Cold-chain Temperature Bounds */}
          <fieldset className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                <Thermometer className="size-4" />
              </span>
              <legend className="text-sm font-extrabold text-slate-900">
                {t("form.rangeSection")}
              </legend>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor={`${baseId}-min-temp`}
                  className="text-xs font-bold text-slate-700"
                >
                  {t("form.minTemp")} <span className="text-rose-600">*</span>
                </label>
                <Input
                  id={`${baseId}-min-temp`}
                  type="number"
                  step="0.1"
                  value={minTemp}
                  onChange={(e) => setMinTemp(e.target.value)}
                  className="h-10 rounded-xl font-mono text-xs font-bold"
                  aria-invalid={Boolean(fieldErrors.min_temp_celsius)}
                />
                {fieldErrors.min_temp_celsius && (
                  <p className="text-xs font-semibold text-rose-600">
                    {fieldErrors.min_temp_celsius}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={`${baseId}-max-temp`}
                  className="text-xs font-bold text-slate-700"
                >
                  {t("form.maxTemp")} <span className="text-rose-600">*</span>
                </label>
                <Input
                  id={`${baseId}-max-temp`}
                  type="number"
                  step="0.1"
                  value={maxTemp}
                  onChange={(e) => setMaxTemp(e.target.value)}
                  className="h-10 rounded-xl font-mono text-xs font-bold"
                  aria-invalid={Boolean(fieldErrors.max_temp_celsius)}
                />
                {fieldErrors.max_temp_celsius && (
                  <p className="text-xs font-semibold text-rose-600">
                    {fieldErrors.max_temp_celsius}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`${baseId}-q10`}
                className="block text-xs font-bold text-slate-700"
              >
                {t("form.q10")}
              </label>
              <Input
                id={`${baseId}-q10`}
                type="text"
                inputMode="decimal"
                value={q10}
                onChange={(e) => setQ10(e.target.value)}
                className="h-10 rounded-xl font-mono text-xs font-bold sm:max-w-40"
                aria-invalid={Boolean(fieldErrors.shelf_life_q10)}
                aria-describedby={`${baseId}-q10-hint`}
              />
              <p
                id={`${baseId}-q10-hint`}
                className="text-[11px] font-medium text-slate-500"
              >
                {t("form.q10Hint")}
                {mode === "edit" && ` ${t("form.q10UpdateNote")}`}
              </p>
              {fieldErrors.shelf_life_q10 && (
                <p className="text-xs font-semibold text-rose-600">
                  {fieldErrors.shelf_life_q10}
                </p>
              )}
            </div>

            {mode === "edit" && (
              <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-slate-800">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="size-4 accent-[#0F172A]"
                  />
                  <span>{t("form.isActive")}</span>
                </label>
                <p className="text-[11px] font-medium text-slate-500">
                  {t("form.tempUpdateNote")}
                </p>
              </div>
            )}
          </fieldset>
        </div>

        {/* Right Preview & Validation Checklist */}
        <aside className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                  <QrCode className="size-4" />
                </span>
                <h2 className="text-sm font-extrabold text-slate-900">
                  {t("form.structureSection")}
                </h2>
              </div>
              <span className="rounded-lg bg-blue-50 px-2.5 py-1 font-mono text-[10px] font-bold text-[#2563EB]">
                GCP: {gcp}
              </span>
            </div>

            <div className="mt-4 rounded-2xl bg-[#0F172A] p-5 text-center text-white">
              <div className="font-mono text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                {t("form.gtinName")}
              </div>
              <div className="mt-2 font-mono text-lg font-extrabold tracking-wider text-white">
                (01) {formatGtin14(normalizedGtin || `0${gcp}000018`)}
              </div>
              <div className="mt-2 text-[11px] font-medium text-blue-300">
                {isTempValid
                  ? t("form.rangeSummary", {
                      parsedMin: formatTemperature(parsedMin, locale),
                      parsedMax: formatTemperature(parsedMax, locale),
                    })
                  : t("form.rangeMissing")}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-4 gap-2 text-center">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2">
                <div className="font-mono text-xs font-bold text-slate-800">
                  {normalizedGtin ? normalizedGtin.slice(0, 1) : "0"}
                </div>
                <div className="mt-0.5 text-[10px] font-medium text-slate-400">
                  {t("form.partIndicator")}
                </div>
              </div>
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-2">
                <div className="truncate font-mono text-xs font-bold text-[#2563EB]">
                  {gcp}
                </div>
                <div className="mt-0.5 text-[10px] font-medium text-slate-400">
                  {t("form.partPrefix")}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2">
                <div className="truncate font-mono text-xs font-bold text-slate-800">
                  {normalizedGtin.length === 14
                    ? normalizedGtin.slice(1 + gcp.length, 13)
                    : "ItemRef"}
                </div>
                <div className="mt-0.5 text-[10px] font-medium text-slate-400">
                  {t("form.partItem")}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2">
                <div className="font-mono text-xs font-bold text-slate-800">
                  {normalizedGtin.length === 14
                    ? normalizedGtin.slice(13)
                    : "Mod10"}
                </div>
                <div className="mt-0.5 text-[10px] font-medium text-slate-400">
                  {t("form.partCheck")}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                <ClipboardCheck className="size-4" />
              </span>
              <h2 className="text-sm font-extrabold text-slate-900">
                {t("form.checksSection")}
              </h2>
            </div>

            <ul className="space-y-2.5 text-xs">
              {[
                {
                  label: t("form.checkGtin", { gcp }),
                  passed: mode === "edit" || Boolean(liveGtinCheck?.valid),
                },
                {
                  label: t("form.checkName"),
                  passed: Boolean(name.trim()),
                },
                {
                  label: t("form.checkRange"),
                  passed: isTempValid,
                },
              ].map((item) => (
                <li
                  key={item.label}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
                >
                  <span className="flex items-center gap-2 font-semibold text-slate-700">
                    <CheckCircle2
                      className={cn(
                        "size-4 shrink-0",
                        item.passed ? "text-[#2563EB]" : "text-slate-300",
                      )}
                    />
                    <span>{item.label}</span>
                  </span>
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 font-mono text-[10px] font-bold",
                      item.passed
                        ? "bg-blue-50 text-[#2563EB]"
                        : "bg-slate-200/70 text-slate-500",
                    )}
                  >
                    {item.passed ? tApp("checkPassed") : tApp("checkPending")}
                  </span>
                </li>
              ))}
            </ul>

            <div className="space-y-2.5 pt-2">
              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-11 w-full gap-2 rounded-xl bg-[#0F172A] text-xs font-extrabold text-white hover:bg-[#1E293B]"
              >
                <span>
                  {isSubmitting
                    ? tApp("loading")
                    : mode === "create"
                      ? t("form.createSubmit")
                      : tApp("save")}
                </span>
                <ArrowRight className="size-4" />
              </Button>
              <Button
                asChild
                type="button"
                variant="outline"
                className="h-10 w-full rounded-xl border-slate-200 text-xs font-bold text-slate-700"
              >
                <Link href="/catalog/products">{t("backToList")}</Link>
              </Button>
            </div>
          </div>
        </aside>
      </form>
    </section>
  );
}
