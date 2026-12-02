"use client";

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Info,
  KeyRound,
  Shield,
  ShieldCheck,
  UserCog,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { useSession } from "@/components/app-shell";
import { ProblemBanner } from "@/components/problem-banner";
import { ActiveStateBadge, RoleBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Link, useRouter } from "@/i18n/navigation";
import { type ApiProblem, isApiError } from "@/lib/api/errors";
import { mapProblemFieldErrors } from "@/lib/api/form-errors";
import {
  canManageUsers,
  canModifyUserRoleOrActive,
} from "@/lib/auth/permission";
import { cn } from "@/lib/utils";
import {
  useCreateUserMutation,
  useUpdateUserMutation,
  useUserDetailQuery,
} from "../queries";
import type { Role } from "../types";

const ROLE_OPTIONS: readonly Role[] = [
  "ADMIN",
  "WAREHOUSE_MANAGER",
  "DRIVER",
  "INSPECTOR",
];

const ROLE_CAPABILITIES: Record<Role, string> = {
  ADMIN:
    "Toàn quyền quản trị doanh nghiệp, người dùng, danh mục GS1 và vận hành chuỗi lạnh.",
  WAREHOUSE_MANAGER:
    "Quản lý danh mục sản phẩm/địa điểm, lô hàng, tồn kho, chuyến hàng và thu hồi khẩn cấp.",
  DRIVER:
    "Vận hành chuyến hàng được phân công trên Driver Mobile PWA (nhận hàng, giao hàng).",
  INSPECTOR:
    "Quyền tra cứu, giám sát độc lập toàn bộ chuyến hàng, lô hàng và cảnh báo vi phạm nhiệt độ.",
};

export function UserFormView({
  mode,
  userId,
}: {
  mode: "create" | "edit";
  userId?: string;
}) {
  const { user: currentUser } = useSession();
  const router = useRouter();
  const t = useTranslations("users");
  const tApp = useTranslations("app");
  const tRole = useTranslations("role");
  const tErrors = useTranslations("errors");
  const tPerm = useTranslations("permissions");
  const baseId = useId();

  const allowed = canManageUsers(currentUser);
  const detailQuery = useUserDetailQuery(
    userId ?? "",
    allowed && mode === "edit" && Boolean(userId),
  );
  const createMutation = useCreateUserMutation();
  const updateMutation = useUpdateUserMutation(userId ?? "");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<Role>("WAREHOUSE_MANAGER");
  const [isActive, setIsActive] = useState(true);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState(false);

  const targetUser = detailQuery.data;

  useEffect(() => {
    if (mode === "edit" && targetUser) {
      setEmail(targetUser.email);
      setFullName(targetUser.full_name);
      setPhone(targetUser.phone ?? "");
      setRole(targetUser.role);
      setIsActive(targetUser.is_active);
    }
  }, [mode, targetUser]);

  if (!allowed) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-6 text-xs font-bold text-amber-900">
        <Shield className="size-5 text-amber-600" />
        <span>{tPerm("adminRequired")}</span>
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
          href="/users"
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

  const selfModifyCheck =
    mode === "edit" && targetUser
      ? canModifyUserRoleOrActive(currentUser, targetUser)
      : { allowed: true };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const emailOk = mode === "edit" || /\S+@\S+\.\S+/.test(email.trim());
  const passwordOk = mode === "edit" || password.length >= 12;
  const fullNameOk = fullName.trim().length > 0;

  const preconditions = [
    {
      id: "email",
      label: "Địa chỉ Email định danh hợp lệ",
      ok: emailOk,
    },
    ...(mode === "create"
      ? [
          {
            id: "password",
            label: "Mật khẩu khởi tạo tối thiểu 12 ký tự",
            ok: passwordOk,
          },
        ]
      : []),
    {
      id: "fullName",
      label: "Họ và tên nhân sự đã khai báo",
      ok: fullNameOk,
    },
    {
      id: "role",
      label: `Phân quyền ABAC (${role})`,
      ok: Boolean(role),
    },
  ];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setProblem(null);
    setFieldErrors({});
    setSavedNotice(false);

    const nextFieldErrors: Record<string, string> = {};
    if (!fullName.trim()) {
      nextFieldErrors.full_name = tErrors("field.REQUIRED");
    }
    if (mode === "create") {
      if (!email.trim()) {
        nextFieldErrors.email = tErrors("field.REQUIRED");
      }
      if (!password) {
        nextFieldErrors.password = tErrors("field.REQUIRED");
      } else if (password.length < 12) {
        nextFieldErrors.password = tErrors("field.TOO_SHORT");
      }
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    try {
      if (mode === "create") {
        const created = await createMutation.mutateAsync({
          email: email.trim(),
          password,
          full_name: fullName.trim(),
          phone: phone.trim() ? phone.trim() : null,
          role,
        });
        router.push(`/users/${created.id}`);
      } else if (userId) {
        const patch: {
          full_name: string;
          phone: string | null;
          role?: Role;
          is_active?: boolean;
        } = {
          full_name: fullName.trim(),
          phone: phone.trim() ? phone.trim() : null,
        };
        if (selfModifyCheck.allowed) {
          patch.role = role;
          patch.is_active = isActive;
        }
        await updateMutation.mutateAsync(patch);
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
      {/* Breadcrumb + Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
            <span>Quản trị Nền tảng</span>
            <span>›</span>
            <Link href="/users" className="hover:text-slate-700">
              {t("title")}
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
        </div>

        <Button
          asChild
          variant="outline"
          className="h-9 rounded-xl border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <Link href="/users">
            <ArrowLeft className="size-3.5" />
            {t("backToList")}
          </Link>
        </Button>
      </div>

      <ProblemBanner problem={problem} />

      {savedNotice && (
        <output className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs font-bold text-emerald-800">
          <CheckCircle2 className="size-4 text-emerald-600" />
          {t("form.savedSuccess")}
        </output>
      )}

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        {/* Left 7 Columns: Fieldsets */}
        <div className="space-y-6 lg:col-span-7">
          {/* Card 1: Account Identity & Contact */}
          <fieldset className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <div className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                <UserCog className="size-4" />
              </div>
              <div>
                <legend className="text-sm font-extrabold text-slate-900">
                  1. Định danh Tài khoản & Liên hệ
                </legend>
                <p className="text-xs font-medium text-slate-500">
                  Thông tin đăng nhập và hồ sơ nhân sự thuộc doanh nghiệp
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`${baseId}-email`}
                className="text-xs font-bold text-slate-700"
              >
                {t("form.email")} <span className="text-rose-600">*</span>
              </label>
              <Input
                id={`${baseId}-email`}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={mode === "edit"}
                placeholder="binh@sgfresh.example"
                aria-invalid={Boolean(fieldErrors.email)}
                className="h-10 rounded-xl border-slate-200 font-mono text-xs font-semibold"
              />
              {fieldErrors.email && (
                <p className="text-xs font-semibold text-rose-600">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            {mode === "create" && (
              <div className="space-y-1.5">
                <label
                  htmlFor={`${baseId}-password`}
                  className="flex items-center gap-1.5 text-xs font-bold text-slate-700"
                >
                  <KeyRound className="size-3.5 text-slate-400" />
                  {t("form.initialPassword")}{" "}
                  <span className="text-rose-600">*</span>
                </label>
                <Input
                  id={`${baseId}-password`}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  aria-invalid={Boolean(fieldErrors.password)}
                  className="h-10 rounded-xl border-slate-200 text-xs font-medium"
                />
                <p className="text-[11px] font-medium text-slate-400">
                  {t("form.passwordHint")}
                </p>
                {fieldErrors.password && (
                  <p className="text-xs font-semibold text-rose-600">
                    {fieldErrors.password}
                  </p>
                )}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor={`${baseId}-fullName`}
                  className="text-xs font-bold text-slate-700"
                >
                  {t("form.fullName")} <span className="text-rose-600">*</span>
                </label>
                <Input
                  id={`${baseId}-fullName`}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nguyễn Văn Bình"
                  aria-invalid={Boolean(fieldErrors.full_name)}
                  className="h-10 rounded-xl border-slate-200 text-xs font-medium"
                />
                {fieldErrors.full_name && (
                  <p className="text-xs font-semibold text-rose-600">
                    {fieldErrors.full_name}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={`${baseId}-phone`}
                  className="text-xs font-bold text-slate-700"
                >
                  {t("form.phone")}
                </label>
                <Input
                  id={`${baseId}-phone`}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0901 234 567"
                  aria-invalid={Boolean(fieldErrors.phone)}
                  className="h-10 rounded-xl border-slate-200 font-mono text-xs font-medium"
                />
                {fieldErrors.phone && (
                  <p className="text-xs font-semibold text-rose-600">
                    {fieldErrors.phone}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          {/* Card 2: ABAC Role & Account Status */}
          <fieldset className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <div className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                <ShieldCheck className="size-4" />
              </div>
              <div>
                <legend className="text-sm font-extrabold text-slate-900">
                  2. Phân quyền Vai trò ABAC & Trạng thái
                </legend>
                <p className="text-xs font-medium text-slate-500">
                  Kiểm soát truy cập theo vai trò nghiệp vụ chuỗi cung ứng lạnh
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor={`${baseId}-role`}
                  className="text-xs font-bold text-slate-700"
                >
                  {t("form.role")} <span className="text-rose-600">*</span>
                </label>
                <Select
                  value={role}
                  onValueChange={(value) => setRole(value as Role)}
                  disabled={!selfModifyCheck.allowed}
                >
                  <SelectTrigger
                    id={`${baseId}-role`}
                    className="h-10 rounded-xl border-slate-200 text-xs font-bold"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLE_OPTIONS.map((item) => (
                      <SelectItem key={item} value={item}>
                        {tRole(item)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldErrors.role && (
                  <p className="text-xs font-semibold text-rose-600">
                    {fieldErrors.role}
                  </p>
                )}
              </div>

              {mode === "edit" && (
                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-slate-700">
                    {t("form.accountStatus")}
                  </span>
                  <label
                    className={cn(
                      "flex h-10 items-center justify-between rounded-xl border border-slate-200 px-3.5 text-xs font-bold",
                      !selfModifyCheck.allowed
                        ? "cursor-not-allowed bg-slate-50 opacity-70"
                        : "cursor-pointer hover:bg-slate-50",
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={isActive}
                        onChange={(e) => setIsActive(e.target.checked)}
                        disabled={!selfModifyCheck.allowed}
                        className="size-4 accent-[#0F172A]"
                      />
                      <span className="text-slate-800">
                        {isActive ? t("active") : t("inactive")}
                      </span>
                    </span>
                    <ActiveStateBadge
                      active={isActive}
                      activeLabel={t("active")}
                      inactiveLabel={t("inactive")}
                    />
                  </label>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs font-medium text-slate-600">
              <span className="font-bold text-slate-800">
                Phạm vi quyền ({tRole(role)}):{" "}
              </span>
              {ROLE_CAPABILITIES[role]}
            </div>

            {!selfModifyCheck.allowed && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs font-semibold text-amber-900">
                <Info className="mt-0.5 size-4 shrink-0 text-amber-600" />
                <span>{tPerm("cannotModifySelf")}</span>
              </div>
            )}
          </fieldset>
        </div>

        {/* Right 5 Columns: Dark Identity Preview + Checklist */}
        <div className="space-y-6 lg:col-span-5">
          {/* Dark ABAC Identity Card */}
          <div className="rounded-2xl bg-[#0F172A] p-5 text-white shadow-sm">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold tracking-widest text-blue-400 uppercase">
                VERITRACE ABAC CREDENTIAL
              </span>
              <RoleBadge
                role={role}
                label={tRole(role)}
                className="border-white/15 bg-white/10 text-white"
              />
            </div>

            <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-4 text-left">
              <p className="text-sm font-extrabold text-white">
                {fullName.trim() || "Nhân sự mới"}
              </p>
              <p className="mt-0.5 font-mono text-xs text-slate-300">
                {email.trim() || "user@enterprise.example"}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/10 pt-3 text-left">
                <div>
                  <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Tenant Code
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-bold text-white">
                    {currentUser?.tenant.code ?? "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    GS1 Company Prefix
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-bold text-blue-300">
                    {currentUser?.tenant.gs1_company_prefix ?? "—"}
                  </p>
                </div>
              </div>
            </div>

            <p className="mt-3 text-center text-[11px] font-medium text-slate-400">
              Mọi phiên JWT RS256 đều được gắn chặt với Tenant & Role này
            </p>
          </div>

          {/* Preconditions Checklist + Submit */}
          <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
              <ClipboardCheck className="size-4 text-[#2563EB]" />
              <h2 className="text-sm font-extrabold text-slate-900">
                Kiểm tra Điều kiện Nghiệp vụ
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

            <div className="space-y-2.5 pt-2">
              <Button
                type="submit"
                disabled={isSubmitting}
                className="h-11 w-full rounded-xl bg-[#0F172A] text-xs font-bold text-white hover:bg-[#1E293B]"
              >
                {isSubmitting
                  ? tApp("loading")
                  : mode === "create"
                    ? t("form.createSubmit")
                    : tApp("save")}
                <ArrowRight className="size-4" />
              </Button>

              <Button
                asChild
                type="button"
                variant="outline"
                className="h-10 w-full rounded-xl border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                <Link href="/users">{tApp("cancel")}</Link>
              </Button>
            </div>
          </div>
        </div>
      </form>
    </section>
  );
}
