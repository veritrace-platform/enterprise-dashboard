"use client";

import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Layers,
  MapPin,
  QrCode,
  Shield,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";
import { useSession } from "@/components/app-shell";
import { ProblemBanner } from "@/components/problem-banner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLocationsQuery } from "@/features/locations";
import { useProductsQuery } from "@/features/products";
import { Link, useRouter } from "@/i18n/navigation";
import { type ApiProblem, isApiError } from "@/lib/api/errors";
import { mapProblemFieldErrors } from "@/lib/api/form-errors";
import { canCommissionLot } from "@/lib/auth/permission";
import { formatGtin14 } from "@/lib/gs1/check-digit";
import { cn } from "@/lib/utils";
import { formatQuantity, formatTemperature } from "@/utils/format";
import { useCommissionLotMutation } from "../queries";

export function CreateLotFormView() {
  const { user } = useSession();
  const locale = useLocale();
  const router = useRouter();
  const t = useTranslations("lots");
  const tApp = useTranslations("app");
  const tErrors = useTranslations("errors");
  const tPerm = useTranslations("permissions");
  const baseId = useId();

  const allowed = canCommissionLot(user);
  const productsQuery = useProductsQuery(
    { is_active: true, limit: 100 },
    allowed,
  );
  const locationsQuery = useLocationsQuery(
    { is_active: true, limit: 100 },
    allowed,
  );
  const commissionMutation = useCommissionLotMutation();

  const today = new Date().toISOString().slice(0, 10);
  const [productId, setProductId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [lotNumber, setLotNumber] = useState("");
  const [productionDate, setProductionDate] = useState(today);
  const [expirationDate, setExpirationDate] = useState("");
  const [quantity, setQuantity] = useState("100");
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const products = productsQuery.data?.items ?? [];
  const locations = locationsQuery.data?.items ?? [];

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId) ?? null,
    [productId, products],
  );
  const selectedLocation = useMemo(
    () => locations.find((l) => l.id === locationId) ?? null,
    [locationId, locations],
  );

  if (!allowed) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-6 text-xs font-bold text-amber-900">
        <Shield className="size-5 text-amber-600" />
        <span>{tPerm("operationalRoleRequired")}</span>
      </div>
    );
  }

  const parsedQty = Number(quantity);
  const isQtyValid = Number.isInteger(parsedQty) && parsedQty > 0;
  const isDateValid = Boolean(
    productionDate && expirationDate && expirationDate >= productionDate,
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setProblem(null);
    setFieldErrors({});

    const nextErrors: Record<string, string> = {};
    if (!productId) nextErrors.product_id = tErrors("field.REQUIRED");
    if (!locationId)
      nextErrors.commissioned_location_id = tErrors("field.REQUIRED");
    if (!lotNumber.trim()) nextErrors.lot_number = tErrors("field.REQUIRED");
    if (!productionDate) nextErrors.production_date = tErrors("field.REQUIRED");
    if (!expirationDate) nextErrors.expiration_date = tErrors("field.REQUIRED");
    if (productionDate && expirationDate && expirationDate < productionDate) {
      nextErrors.expiration_date = t("create.dateOrderError");
    }
    if (!isQtyValid) {
      nextErrors.quantity_commissioned = tErrors("field.OUT_OF_RANGE");
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    try {
      const created = await commissionMutation.mutateAsync({
        product_id: productId,
        commissioned_location_id: locationId,
        lot_number: lotNumber.trim(),
        production_date: productionDate,
        expiration_date: expirationDate,
        quantity_commissioned: parsedQty,
      });
      router.push(`/lots/${created.id}`);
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
          <Link href="/lots" className="hover:text-slate-700">
            {t("breadcrumb")}
          </Link>
          <span>›</span>
          <span className="text-[#2563EB]">{t("create.title")}</span>
        </div>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
          {t("create.title")}
        </h1>
        <p className="mt-0.5 text-sm font-medium text-slate-500">
          {t("create.subtitle")}
        </p>
      </header>

      <ProblemBanner problem={problem} />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        <div className="space-y-5 lg:col-span-7">
          {/* Card 1: Product & Lot Info */}
          <fieldset className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                <Layers className="size-4" />
              </span>
              <legend className="text-sm font-extrabold text-slate-900">
                {t("create.identitySection")}
              </legend>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`${baseId}-product`}
                className="text-xs font-bold text-slate-700"
              >
                {t("create.productLabel")}{" "}
                <span className="text-rose-600">*</span>
              </label>
              <Select value={productId} onValueChange={setProductId}>
                <SelectTrigger
                  id={`${baseId}-product`}
                  className="h-10 w-full rounded-xl text-xs font-semibold"
                >
                  <SelectValue placeholder={t("create.productPlaceholder")} />
                </SelectTrigger>
                <SelectContent>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id} className="text-xs">
                      {t("create.productOption", {
                        pName: p.name,
                        gtin: p.gtin,
                      })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldErrors.product_id && (
                <p className="text-xs font-semibold text-rose-600">
                  {fieldErrors.product_id}
                </p>
              )}
            </div>

            {selectedProduct && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-200/80 bg-blue-50/50 px-4 py-3 text-xs">
                <div>
                  <div className="font-bold text-slate-900">
                    {selectedProduct.name}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500">
                    GTIN-14: {formatGtin14(selectedProduct.gtin)}
                  </div>
                </div>
                <span className="rounded-lg border border-blue-200 bg-white px-2.5 py-1 font-mono font-extrabold text-[#2563EB]">
                  {formatTemperature(selectedProduct.min_temp_celsius, locale)}{" "}
                  –{" "}
                  {formatTemperature(selectedProduct.max_temp_celsius, locale)}
                </span>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor={`${baseId}-lot-number`}
                  className="text-xs font-bold text-slate-700"
                >
                  {t("create.lotNumberLabel")}{" "}
                  <span className="text-rose-600">*</span>
                </label>
                <Input
                  id={`${baseId}-lot-number`}
                  value={lotNumber}
                  onChange={(e) => setLotNumber(e.target.value)}
                  placeholder="L2026-11-26A"
                  className="h-10 rounded-xl font-mono text-xs font-bold"
                  aria-invalid={Boolean(fieldErrors.lot_number)}
                />
                {fieldErrors.lot_number && (
                  <p className="text-xs font-semibold text-rose-600">
                    {fieldErrors.lot_number}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={`${baseId}-quantity`}
                  className="text-xs font-bold text-slate-700"
                >
                  {t("create.quantityLabel")}{" "}
                  <span className="text-rose-600">*</span>
                </label>
                <Input
                  id={`${baseId}-quantity`}
                  type="number"
                  min={1}
                  step={1}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="h-10 rounded-xl font-mono text-xs font-bold"
                  aria-invalid={Boolean(fieldErrors.quantity_commissioned)}
                />
                {fieldErrors.quantity_commissioned && (
                  <p className="text-xs font-semibold text-rose-600">
                    {fieldErrors.quantity_commissioned}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          {/* Card 2: Dates & Commissioned Location */}
          <fieldset className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                <MapPin className="size-4" />
              </span>
              <legend className="text-sm font-extrabold text-slate-900">
                {t("create.datesSection")}
              </legend>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor={`${baseId}-prod-date`}
                  className="text-xs font-bold text-slate-700"
                >
                  {t("create.productionDateLabel")}{" "}
                  <span className="text-rose-600">*</span>
                </label>
                <Input
                  id={`${baseId}-prod-date`}
                  type="date"
                  value={productionDate}
                  onChange={(e) => setProductionDate(e.target.value)}
                  className="h-10 rounded-xl font-mono text-xs font-semibold"
                  aria-invalid={Boolean(fieldErrors.production_date)}
                />
                {fieldErrors.production_date && (
                  <p className="text-xs font-semibold text-rose-600">
                    {fieldErrors.production_date}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={`${baseId}-exp-date`}
                  className="text-xs font-bold text-slate-700"
                >
                  {t("create.expirationDateLabel")}{" "}
                  <span className="text-rose-600">*</span>
                </label>
                <Input
                  id={`${baseId}-exp-date`}
                  type="date"
                  value={expirationDate}
                  onChange={(e) => setExpirationDate(e.target.value)}
                  className="h-10 rounded-xl font-mono text-xs font-semibold"
                  aria-invalid={Boolean(fieldErrors.expiration_date)}
                />
                {fieldErrors.expiration_date && (
                  <p className="text-xs font-semibold text-rose-600">
                    {fieldErrors.expiration_date}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`${baseId}-location`}
                className="text-xs font-bold text-slate-700"
              >
                {t("create.locationLabel")}{" "}
                <span className="text-rose-600">*</span>
              </label>
              <Select value={locationId} onValueChange={setLocationId}>
                <SelectTrigger
                  id={`${baseId}-location`}
                  className="h-10 w-full rounded-xl text-xs font-semibold"
                >
                  <SelectValue placeholder={t("create.locationPlaceholder")} />
                </SelectTrigger>
                <SelectContent>
                  {locations.map((loc) => (
                    <SelectItem key={loc.id} value={loc.id} className="text-xs">
                      {t("create.locationOption", {
                        locName: loc.name,
                        locGln: loc.gln,
                      })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldErrors.commissioned_location_id && (
                <p className="text-xs font-semibold text-rose-600">
                  {fieldErrors.commissioned_location_id}
                </p>
              )}
            </div>
          </fieldset>
        </div>

        {/* Right Summary & Checklist Column */}
        <aside className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                  <QrCode className="size-4" />
                </span>
                <h2 className="text-sm font-extrabold text-slate-900">
                  {t("create.elementSection")}
                </h2>
              </div>
              <span className="rounded-lg bg-blue-50 px-2.5 py-1 font-mono text-[10px] font-bold text-[#2563EB]">
                AI (01)(10)
              </span>
            </div>

            <div className="mt-4 rounded-2xl bg-[#0F172A] p-5 text-center text-white">
              <div className="font-mono text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                {t("create.elementHint")}
              </div>
              <div className="mt-2 break-all font-mono text-sm font-extrabold tracking-wider text-white">
                (01){selectedProduct?.gtin ?? "00000000000000"}(10)
                {lotNumber.trim() || "LOT-ID"}
              </div>
              <div className="mt-2 text-[11px] font-medium text-blue-300">
                {t("create.commissionAt")}{" "}
                {isQtyValid ? formatQuantity(parsedQty, locale) : 0}{" "}
                {t("create.commissionQuantity", {
                  selectedLocationName:
                    selectedLocation?.name ?? t("create.noLocation"),
                })}
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                <ClipboardCheck className="size-4" />
              </span>
              <h2 className="text-sm font-extrabold text-slate-900">
                {t("create.checksSection")}
              </h2>
            </div>

            <ul className="space-y-2.5 text-xs">
              {[
                {
                  label: t("create.checkProduct"),
                  passed: Boolean(selectedProduct),
                },
                {
                  label: t("create.checkLotNumber"),
                  passed: Boolean(lotNumber.trim()),
                },
                {
                  label: t("create.checkQuantity"),
                  passed: isQtyValid,
                },
                {
                  label: t("create.checkDates"),
                  passed: isDateValid,
                },
                {
                  label: t("create.checkLocation"),
                  passed: Boolean(selectedLocation),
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
                disabled={commissionMutation.isPending}
                className="h-11 w-full gap-2 rounded-xl bg-[#0F172A] text-xs font-extrabold text-white hover:bg-[#1E293B]"
              >
                <span>
                  {commissionMutation.isPending
                    ? tApp("loading")
                    : t("create.submit")}
                </span>
                <ArrowRight className="size-4" />
              </Button>
              <Button
                asChild
                type="button"
                variant="outline"
                className="h-10 w-full rounded-xl border-slate-200 text-xs font-bold text-slate-700"
              >
                <Link href="/lots">{t("backToList")}</Link>
              </Button>
            </div>
          </div>
        </aside>
      </form>
    </section>
  );
}
