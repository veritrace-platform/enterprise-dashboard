"use client";

import {
  ArrowRight,
  Barcode,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  Shield,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { useSession } from "@/components/app-shell";
import { ProblemBanner } from "@/components/problem-banner";
import { ActiveStateBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { type ApiProblem, isApiError } from "@/lib/api/errors";
import { mapProblemFieldErrors } from "@/lib/api/form-errors";
import { canManageTenantProfile } from "@/lib/auth/permission";
import { cn } from "@/lib/utils";
import {
  useTenantProfileQuery,
  useUpdateTenantProfileMutation,
} from "../queries";
import { SettingsTabs } from "./settings-tabs";

const EXTENSION_DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

export function TenantSettingsView() {
  const { user } = useSession();
  const t = useTranslations("settings");
  const tApp = useTranslations("app");
  const tErrors = useTranslations("errors");
  const tPerm = useTranslations("permissions");
  const tStatus = useTranslations("status");
  const baseId = useId();

  const allowed = canManageTenantProfile(user);
  const tenantQuery = useTenantProfileQuery(allowed);
  const updateMutation = useUpdateTenantProfileMutation();

  const [legalName, setLegalName] = useState("");
  const [extensionDigit, setExtensionDigit] = useState("0");
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState(false);

  const tenant = tenantQuery.data;

  useEffect(() => {
    if (tenant) {
      setLegalName(tenant.legal_name);
      setExtensionDigit(String(tenant.sscc_extension_digit));
    }
  }, [tenant]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setProblem(null);
    setFieldErrors({});
    setSavedNotice(false);

    if (!legalName.trim()) {
      setFieldErrors({ legal_name: tErrors("field.REQUIRED") });
      return;
    }

    try {
      await updateMutation.mutateAsync({
        legal_name: legalName.trim(),
        sscc_extension_digit: Number(extensionDigit),
      });
      setSavedNotice(true);
    } catch (error) {
      if (isApiError(error)) {
        setProblem(error.problem);
        setFieldErrors(mapProblemFieldErrors(error.problem, tErrors));
      }
    }
  }

  const gcp = tenant?.gs1_company_prefix ?? "8930001";
  const serialLen = Math.max(1, 16 - gcp.length);
  const sampleSerial = `${"0".repeat(Math.max(0, serialLen - 1))}1`;

  const preconditions = [
    {
      id: "legalName",
      label: "Tên pháp nhân doanh nghiệp hợp lệ",
      ok: legalName.trim().length > 0,
    },
    {
      id: "extDigit",
      label: `SSCC Extension Digit (${extensionDigit}) trong dải 0–9`,
      ok: EXTENSION_DIGITS.includes(extensionDigit),
    },
    {
      id: "gcp",
      label: `GS1 Company Prefix cố định (${gcp})`,
      ok: Boolean(tenant?.gs1_company_prefix),
    },
  ];

  return (
    <section className="space-y-5 pb-10">
      {/* Breadcrumb + Header */}
      <div>
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
          <span>Quản trị Nền tảng</span>
          <span>›</span>
          <span>{t("title")}</span>
          <span>›</span>
          <span className="text-[#2563EB]">{t("tenantCardTitle")}</span>
        </div>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
          {t("title")}
        </h1>
        <p className="mt-0.5 text-sm font-medium text-slate-500">
          {t("subtitle")}
        </p>
      </div>

      <SettingsTabs />

      {!allowed ? (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-6 text-xs font-bold text-amber-900">
          <Shield className="size-5 text-amber-600" />
          <span>{tPerm("adminRequired")}</span>
        </div>
      ) : tenantQuery.isLoading ? (
        <div className="h-80 animate-pulse rounded-2xl bg-slate-100" />
      ) : (
        tenant && (
          <>
            <ProblemBanner
              problem={
                problem ??
                (isApiError(tenantQuery.error)
                  ? tenantQuery.error.problem
                  : null)
              }
            />

            {savedNotice && (
              <output className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs font-bold text-emerald-800">
                <CheckCircle2 className="size-4 text-emerald-600" />
                {t("tenantUpdated")}
              </output>
            )}

            <form
              onSubmit={handleSubmit}
              className="grid grid-cols-1 gap-6 lg:grid-cols-12"
            >
              {/* Left 7 Columns */}
              <div className="space-y-6 lg:col-span-7">
                {/* Immutable GS1 & Tax Identifiers */}
                <fieldset className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
                  <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                    <div className="flex size-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                      <Lock className="size-4" />
                    </div>
                    <div>
                      <legend className="text-sm font-extrabold text-slate-900">
                        1. Định danh Pháp lý & GS1 Bất biến
                      </legend>
                      <p className="text-xs font-medium text-slate-500">
                        Được khóa cứng sau khi khởi tạo Tenant để bảo toàn tính
                        toàn vẹn chuỗi mã GS1
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                      <p className="text-[11px] font-semibold text-slate-400">
                        {t("tenantCode")}
                      </p>
                      <p className="mt-1 font-mono text-sm font-extrabold text-slate-900">
                        {tenant.code}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                      <p className="text-[11px] font-semibold text-slate-400">
                        {t("taxCode")}
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold text-slate-800">
                        {tenant.tax_code}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                      <p className="text-[11px] font-semibold text-slate-400">
                        {t("gs1CompanyPrefix")}
                      </p>
                      <p className="mt-1 font-mono text-sm font-extrabold text-[#2563EB]">
                        {tenant.gs1_company_prefix}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                      <p className="text-[11px] font-semibold text-slate-400">
                        {t("tenantStatus")}
                      </p>
                      <div className="mt-1">
                        <ActiveStateBadge
                          active={tenant.status === "ACTIVE"}
                          activeLabel={tStatus(tenant.status)}
                          inactiveLabel={tStatus(tenant.status)}
                        />
                      </div>
                    </div>
                  </div>
                </fieldset>

                {/* Editable Enterprise Profile & SSCC Extension */}
                <fieldset className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
                  <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                    <div className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                      <Building2 className="size-4" />
                    </div>
                    <div>
                      <legend className="text-sm font-extrabold text-slate-900">
                        2. {t("tenantCardTitle")}
                      </legend>
                      <p className="text-xs font-medium text-slate-500">
                        {t("tenantCardDesc")}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={`${baseId}-legal-name`}
                      className="text-xs font-bold text-slate-700"
                    >
                      {t("legalName")} <span className="text-rose-600">*</span>
                    </label>
                    <Input
                      id={`${baseId}-legal-name`}
                      value={legalName}
                      onChange={(e) => setLegalName(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.legal_name)}
                      className="h-10 rounded-xl border-slate-200 text-xs font-semibold"
                    />
                    {fieldErrors.legal_name && (
                      <p className="text-xs font-semibold text-rose-600">
                        {fieldErrors.legal_name}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={`${baseId}-ext-digit`}
                      className="text-xs font-bold text-slate-700"
                    >
                      {t("ssccExtensionDigit")}
                    </label>
                    <Select
                      value={extensionDigit}
                      onValueChange={setExtensionDigit}
                    >
                      <SelectTrigger
                        id={`${baseId}-ext-digit`}
                        className="h-10 rounded-xl border-slate-200 font-mono text-xs font-bold"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {EXTENSION_DIGITS.map((digit) => (
                          <SelectItem key={digit} value={digit}>
                            Extension Digit {digit}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-[11px] font-medium text-slate-400">
                      {t("ssccExtensionHint")}
                    </p>
                    {fieldErrors.sscc_extension_digit && (
                      <p className="text-xs font-semibold text-rose-600">
                        {fieldErrors.sscc_extension_digit}
                      </p>
                    )}
                  </div>
                </fieldset>
              </div>

              {/* Right 5 Columns: Dark GS1 SSCC-18 Structure Preview + Submit */}
              <div className="space-y-6 lg:col-span-5">
                <div className="rounded-2xl bg-[#0F172A] p-5 text-center text-white shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold tracking-widest text-blue-400 uppercase">
                      GS1 AI (00) SSCC-18 GENERATOR
                    </span>
                    <Barcode className="size-4 text-slate-400" />
                  </div>

                  <div className="mt-4 rounded-xl border border-white/10 bg-white/5 px-4 py-5">
                    <p className="font-mono text-base font-extrabold tracking-wider text-white">
                      <span className="text-blue-400">(00)</span>{" "}
                      <span className="rounded bg-blue-500/25 px-1.5 py-0.5 text-blue-200">
                        {extensionDigit}
                      </span>{" "}
                      <span>{gcp}</span>{" "}
                      <span className="text-slate-400">{sampleSerial}</span>{" "}
                      <span className="text-emerald-400">C</span>
                    </p>
                    <div className="mt-4 grid grid-cols-4 gap-1.5 text-[10px] font-semibold text-slate-400">
                      <div className="rounded-lg bg-white/5 p-2">
                        <p className="font-mono font-bold text-blue-300">
                          {extensionDigit}
                        </p>
                        <p className="mt-0.5">Ext</p>
                      </div>
                      <div className="rounded-lg bg-white/5 p-2">
                        <p className="font-mono font-bold text-white">{gcp}</p>
                        <p className="mt-0.5">GCP</p>
                      </div>
                      <div className="rounded-lg bg-white/5 p-2">
                        <p className="font-mono font-bold text-slate-300">
                          {serialLen} số
                        </p>
                        <p className="mt-0.5">Serial</p>
                      </div>
                      <div className="rounded-lg bg-white/5 p-2">
                        <p className="font-mono font-bold text-emerald-400">
                          Mod10
                        </p>
                        <p className="mt-0.5">Check</p>
                      </div>
                    </div>
                  </div>

                  <p className="mt-3 text-[11px] font-medium text-slate-400">
                    Áp dụng cho các chuyến hàng cấp mới SSCC tự động
                  </p>
                </div>

                {/* Preconditions + Save */}
                <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
                  <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
                    <ClipboardCheck className="size-4 text-[#2563EB]" />
                    <h2 className="text-sm font-extrabold text-slate-900">
                      Kiểm tra Cấu hình Doanh nghiệp
                    </h2>
                  </div>

                  <ul className="space-y-2.5">
                    {preconditions.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-xs"
                      >
                        <span className="flex items-center gap-2 font-semibold text-slate-700">
                          <CheckCircle2
                            className={cn(
                              "size-4 shrink-0",
                              item.ok ? "text-emerald-600" : "text-slate-300",
                            )}
                          />
                          {item.label}
                        </span>
                        <span
                          className={cn(
                            "rounded-md px-2 py-0.5 font-mono text-[10px] font-extrabold",
                            item.ok
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700",
                          )}
                        >
                          {item.ok ? "PASS" : "WAIT"}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-2">
                    <Button
                      type="submit"
                      disabled={updateMutation.isPending}
                      className="h-11 w-full rounded-xl bg-[#0F172A] text-xs font-bold text-white hover:bg-[#1E293B]"
                    >
                      {updateMutation.isPending
                        ? tApp("loading")
                        : tApp("save")}
                      <ArrowRight className="size-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </form>
          </>
        )
      )}
    </section>
  );
}
