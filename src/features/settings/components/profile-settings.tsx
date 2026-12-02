"use client";

import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  KeyRound,
  UserCheck,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";
import { useSession } from "@/components/app-shell";
import { ProblemBanner } from "@/components/problem-banner";
import { RoleBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type ApiProblem, isApiError } from "@/lib/api/errors";
import { mapProblemFieldErrors } from "@/lib/api/form-errors";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/utils/format";
import { useChangePasswordMutation, useMeQuery } from "../queries";
import { SettingsTabs } from "./settings-tabs";

export function ProfileSettingsView() {
  const { user } = useSession();
  const locale = useLocale();
  const t = useTranslations("settings");
  const tRole = useTranslations("role");
  const tErrors = useTranslations("errors");
  const tApp = useTranslations("app");
  const baseId = useId();

  const meQuery = useMeQuery(Boolean(user));
  const passwordMutation = useChangePasswordMutation();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [passwordChanged, setPasswordChanged] = useState(false);

  const me = meQuery.data ?? user;

  const hasCurrent = currentPassword.length > 0;
  const hasMinLength = newPassword.length >= 12;
  const matchesConfirm =
    newPassword.length > 0 && confirmPassword === newPassword;

  const securityChecks = [
    {
      id: "current",
      label: "Xác nhận mật khẩu hiện tại",
      ok: hasCurrent,
    },
    {
      id: "length",
      label: "Mật khẩu mới tối thiểu 12 ký tự",
      ok: hasMinLength,
    },
    {
      id: "confirm",
      label: "Nhập lại mật khẩu khớp hoàn toàn",
      ok: matchesConfirm,
    },
  ];

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setProblem(null);
    setFieldErrors({});
    setPasswordChanged(false);

    const nextErrors: Record<string, string> = {};
    if (!currentPassword) {
      nextErrors.current_password = tErrors("field.REQUIRED");
    }
    if (!newPassword) {
      nextErrors.new_password = tErrors("field.REQUIRED");
    } else if (newPassword.length < 12) {
      nextErrors.new_password = tErrors("field.TOO_SHORT");
    }
    if (confirmPassword !== newPassword) {
      nextErrors.confirm_password = t("passwordMismatch");
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    try {
      await passwordMutation.mutateAsync({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordChanged(true);
    } catch (error) {
      if (isApiError(error)) {
        setProblem(error.problem);
        setFieldErrors(mapProblemFieldErrors(error.problem, tErrors));
      }
    }
  }

  return (
    <section className="space-y-5 pb-10">
      {/* Breadcrumb + Header */}
      <div>
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
          <span>Quản trị Nền tảng</span>
          <span>›</span>
          <span>{t("title")}</span>
          <span>›</span>
          <span className="text-[#2563EB]">{t("profileCardTitle")}</span>
        </div>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
          {t("title")}
        </h1>
        <p className="mt-0.5 text-sm font-medium text-slate-500">
          {t("subtitle")}
        </p>
      </div>

      <SettingsTabs />

      <ProblemBanner problem={problem} />

      {passwordChanged && (
        <output className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs font-bold text-emerald-800">
          <CheckCircle2 className="size-4 text-emerald-600" />
          {t("passwordUpdated")}
        </output>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 7 Columns: Profile Summary + Change Password Form */}
        <div className="space-y-6 lg:col-span-7">
          {me && (
            <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <div className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                  <UserCheck className="size-4" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    {t("profileCardTitle")}
                  </h2>
                  <p className="text-xs font-medium text-slate-500">
                    {t("profileCardDesc")}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <p className="text-[11px] font-semibold text-slate-400">
                    {t("fullName")}
                  </p>
                  <p className="mt-1 text-xs font-bold text-slate-900">
                    {me.full_name}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <p className="text-[11px] font-semibold text-slate-400">
                    {t("email")}
                  </p>
                  <p className="mt-1 font-mono text-xs font-bold text-slate-800">
                    {me.email}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <p className="text-[11px] font-semibold text-slate-400">
                    {t("phone")}
                  </p>
                  <p className="mt-1 font-mono text-xs font-semibold text-slate-700">
                    {me.phone ?? "—"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                  <p className="text-[11px] font-semibold text-slate-400">
                    {t("lastLogin")}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-slate-700">
                    {formatDateTime(me.last_login_at, locale).display}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Change Password Card */}
          <form
            onSubmit={handlePasswordSubmit}
            className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
          >
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <div className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                <KeyRound className="size-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  {t("passwordCardTitle")}
                </h2>
                <p className="text-xs font-medium text-slate-500">
                  {t("passwordCardDesc")}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`${baseId}-current-password`}
                className="text-xs font-bold text-slate-700"
              >
                {t("currentPassword")} <span className="text-rose-600">*</span>
              </label>
              <Input
                id={`${baseId}-current-password`}
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                aria-invalid={Boolean(fieldErrors.current_password)}
                className="h-10 rounded-xl border-slate-200 text-xs font-medium"
              />
              {fieldErrors.current_password && (
                <p className="text-xs font-semibold text-rose-600">
                  {fieldErrors.current_password}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor={`${baseId}-new-password`}
                  className="text-xs font-bold text-slate-700"
                >
                  {t("newPassword")} <span className="text-rose-600">*</span>
                </label>
                <Input
                  id={`${baseId}-new-password`}
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.new_password)}
                  className="h-10 rounded-xl border-slate-200 text-xs font-medium"
                />
                {fieldErrors.new_password && (
                  <p className="text-xs font-semibold text-rose-600">
                    {fieldErrors.new_password}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={`${baseId}-confirm-password`}
                  className="text-xs font-bold text-slate-700"
                >
                  {t("confirmPassword")}{" "}
                  <span className="text-rose-600">*</span>
                </label>
                <Input
                  id={`${baseId}-confirm-password`}
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.confirm_password)}
                  className="h-10 rounded-xl border-slate-200 text-xs font-medium"
                />
                {fieldErrors.confirm_password && (
                  <p className="text-xs font-semibold text-rose-600">
                    {fieldErrors.confirm_password}
                  </p>
                )}
              </div>
            </div>

            <p className="text-[11px] font-medium text-slate-400">
              {t("passwordMinLengthHint")}
            </p>

            <div className="pt-1">
              <Button
                type="submit"
                disabled={passwordMutation.isPending}
                className="h-10 rounded-xl bg-[#0F172A] px-5 text-xs font-bold text-white hover:bg-[#1E293B]"
              >
                {passwordMutation.isPending
                  ? tApp("loading")
                  : t("changePasswordSubmit")}
                <ArrowRight className="size-3.5" />
              </Button>
            </div>
          </form>
        </div>

        {/* Right 5 Columns: Dark Session Credential Card + Password Checklist */}
        <div className="space-y-6 lg:col-span-5">
          {me && (
            <div className="rounded-2xl bg-[#0F172A] p-5 text-white shadow-sm">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold tracking-widest text-blue-400 uppercase">
                  ACTIVE SESSION IDENTITY
                </span>
                <RoleBadge
                  role={me.role}
                  label={tRole(me.role)}
                  className="border-white/15 bg-white/10 text-white"
                />
              </div>

              <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="text-sm font-extrabold text-white">
                  {me.tenant.legal_name}
                </p>
                <p className="mt-0.5 font-mono text-xs text-slate-300">
                  Tenant Code: {me.tenant.code}
                </p>

                <div className="mt-4 border-t border-white/10 pt-3">
                  <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    {t("gs1CompanyPrefix")}
                  </p>
                  <p className="mt-1 font-mono text-lg font-extrabold tracking-wider text-blue-300">
                    {me.tenant.gs1_company_prefix}
                  </p>
                </div>
              </div>

              <p className="mt-3 text-center text-[11px] font-medium text-slate-400">
                Đổi mật khẩu sẽ tự động thu hồi các phiên Refresh Token cũ
              </p>
            </div>
          )}

          <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
              <ClipboardCheck className="size-4 text-[#2563EB]" />
              <h2 className="text-sm font-extrabold text-slate-900">
                Tiêu chuẩn Bảo mật Argon2id
              </h2>
            </div>

            <ul className="space-y-2.5">
              {securityChecks.map((item) => (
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
          </div>
        </div>
      </div>
    </section>
  );
}
