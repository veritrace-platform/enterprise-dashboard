"use client";

import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  QrCode,
  Shield,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { useSession } from "@/components/app-shell";
import { LocationMapPicker } from "@/components/map/location-map-picker";
import { ProblemBanner } from "@/components/problem-banner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link, useRouter } from "@/i18n/navigation";
import { type ApiProblem, isApiError } from "@/lib/api/errors";
import { mapProblemFieldErrors } from "@/lib/api/form-errors";
import { canManageLocations, canManageProducts } from "@/lib/auth/permission";
import { formatGln, validateGln } from "@/lib/gs1/gln";
import { cn } from "@/lib/utils";
import {
  useCreateLocationMutation,
  useLocationDetailQuery,
  useUpdateLocationMutation,
} from "../queries";

export function LocationFormView({
  mode,
  locationId,
}: {
  mode: "create" | "edit";
  locationId?: string;
}) {
  const { user } = useSession();
  const router = useRouter();
  const t = useTranslations("locations");
  const tApp = useTranslations("app");
  const tErrors = useTranslations("errors");
  const tPerm = useTranslations("permissions");
  const baseId = useId();

  const canManage = canManageLocations(user);
  const canView = canManageProducts(user);
  const detailQuery = useLocationDetailQuery(
    locationId ?? "",
    canView && mode === "edit" && Boolean(locationId),
  );
  const createMutation = useCreateLocationMutation();
  const updateMutation = useUpdateLocationMutation(locationId ?? "");

  const [gln, setGln] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [countryCode, setCountryCode] = useState("VN");
  const [latitude, setLatitude] = useState("10.773547");
  const [longitude, setLongitude] = useState("106.703945");
  const [radiusMeters, setRadiusMeters] = useState("200");
  const [isActive, setIsActive] = useState(true);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState(false);

  const location = detailQuery.data;

  useEffect(() => {
    if (mode === "edit" && location) {
      setGln(location.gln);
      setName(location.name);
      setAddress(location.address);
      setCity(location.city);
      setCountryCode(location.country_code);
      setLatitude(String(location.latitude));
      setLongitude(String(location.longitude));
      setRadiusMeters(String(location.geo_fence_radius_meters));
      setIsActive(location.is_active);
    }
  }, [mode, location]);

  if ((mode === "create" && !canManage) || (mode === "edit" && !canView)) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-6 text-xs font-bold text-amber-900">
        <Shield className="size-5 text-amber-600" />
        <span>{tPerm("adminRequired")}</span>
      </div>
    );
  }

  if (mode === "edit" && detailQuery.isLoading) {
    return <div className="h-96 animate-pulse rounded-2xl bg-slate-100" />;
  }

  if (mode === "edit" && detailQuery.error) {
    return (
      <div className="space-y-4">
        <Link
          href="/catalog/locations"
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
  const readOnly = mode === "edit" && !canManage;
  const liveGlnCheck = gln.length > 0 ? validateGln(gln, gcp) : null;

  const parsedLat = Number(latitude);
  const parsedLng = Number(longitude);
  const parsedRadius = Number(radiusMeters);
  const coordsValid =
    !Number.isNaN(parsedLat) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    !Number.isNaN(parsedLng) &&
    parsedLng >= -180 &&
    parsedLng <= 180;
  const radiusValid =
    !Number.isNaN(parsedRadius) && parsedRadius >= 50 && parsedRadius <= 5000;
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly) {
      return;
    }
    setProblem(null);
    setFieldErrors({});
    setSavedNotice(false);

    const nextErrors: Record<string, string> = {};
    if (mode === "create") {
      if (!gln) {
        nextErrors.gln = tErrors("field.REQUIRED");
      } else {
        const res = validateGln(gln, gcp);
        if (!res.valid) {
          nextErrors.gln = tErrors(`field.${res.code}`);
        }
      }
    }
    if (!name.trim()) nextErrors.name = tErrors("field.REQUIRED");
    if (!address.trim()) nextErrors.address = tErrors("field.REQUIRED");
    if (!city.trim()) nextErrors.city = tErrors("field.REQUIRED");
    if (countryCode.trim().length !== 2) {
      nextErrors.country_code = tErrors("field.INVALID_FORMAT");
    }
    if (Number.isNaN(parsedLat) || parsedLat < -90 || parsedLat > 90) {
      nextErrors.latitude = tErrors("field.OUT_OF_RANGE");
    }
    if (Number.isNaN(parsedLng) || parsedLng < -180 || parsedLng > 180) {
      nextErrors.longitude = tErrors("field.OUT_OF_RANGE");
    }
    if (!radiusValid) {
      nextErrors.geo_fence_radius_meters = tErrors("field.OUT_OF_RANGE");
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    try {
      if (mode === "create") {
        const created = await createMutation.mutateAsync({
          gln,
          name: name.trim(),
          address: address.trim(),
          city: city.trim(),
          country_code: countryCode.trim().toUpperCase(),
          latitude: Number(parsedLat.toFixed(6)),
          longitude: Number(parsedLng.toFixed(6)),
          geo_fence_radius_meters: Math.round(parsedRadius),
        });
        router.push(`/catalog/locations/${created.id}`);
      } else if (locationId) {
        await updateMutation.mutateAsync({
          name: name.trim(),
          address: address.trim(),
          city: city.trim(),
          country_code: countryCode.trim().toUpperCase(),
          latitude: Number(parsedLat.toFixed(6)),
          longitude: Number(parsedLng.toFixed(6)),
          geo_fence_radius_meters: Math.round(parsedRadius),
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
          <Link href="/catalog/locations" className="hover:text-slate-700">
            Danh mục chuẩn GS1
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
          {/* Card 1: GLN & Address */}
          <fieldset className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                <Building2 className="size-4" />
              </span>
              <legend className="text-sm font-extrabold text-slate-900">
                Định danh Cơ sở GLN-13 &amp; Địa chỉ
              </legend>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor={`${baseId}-gln`}
                  className="text-xs font-bold text-slate-700"
                >
                  {t("form.gln")} <span className="text-rose-600">*</span>
                </label>
                <Input
                  id={`${baseId}-gln`}
                  inputMode="numeric"
                  value={gln}
                  onChange={(e) =>
                    setGln(e.target.value.replace(/\D/g, "").slice(0, 13))
                  }
                  disabled={mode === "edit" || readOnly}
                  placeholder={`${gcp}000025`}
                  className="h-10 rounded-xl font-mono text-xs font-bold"
                  aria-invalid={Boolean(fieldErrors.gln)}
                />
                {mode === "create" && liveGlnCheck && !liveGlnCheck.valid && (
                  <p className="text-xs font-semibold text-amber-700">
                    {tErrors(`field.${liveGlnCheck.code}`)}
                  </p>
                )}
                {fieldErrors.gln && (
                  <p className="text-xs font-semibold text-rose-600">
                    {fieldErrors.gln}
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
                  disabled={readOnly}
                  className="h-10 rounded-xl text-xs font-semibold"
                  aria-invalid={Boolean(fieldErrors.name)}
                />
                {fieldErrors.name && (
                  <p className="text-xs font-semibold text-rose-600">
                    {fieldErrors.name}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`${baseId}-address`}
                className="text-xs font-bold text-slate-700"
              >
                {t("form.address")} <span className="text-rose-600">*</span>
              </label>
              <Input
                id={`${baseId}-address`}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                disabled={readOnly}
                className="h-10 rounded-xl text-xs font-medium"
                aria-invalid={Boolean(fieldErrors.address)}
              />
              {fieldErrors.address && (
                <p className="text-xs font-semibold text-rose-600">
                  {fieldErrors.address}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor={`${baseId}-city`}
                  className="text-xs font-bold text-slate-700"
                >
                  {t("form.city")} <span className="text-rose-600">*</span>
                </label>
                <Input
                  id={`${baseId}-city`}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  disabled={readOnly}
                  className="h-10 rounded-xl text-xs font-semibold"
                  aria-invalid={Boolean(fieldErrors.city)}
                />
                {fieldErrors.city && (
                  <p className="text-xs font-semibold text-rose-600">
                    {fieldErrors.city}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={`${baseId}-country`}
                  className="text-xs font-bold text-slate-700"
                >
                  {t("form.countryCode")}{" "}
                  <span className="text-rose-600">*</span>
                </label>
                <Input
                  id={`${baseId}-country`}
                  value={countryCode}
                  onChange={(e) =>
                    setCountryCode(e.target.value.toUpperCase().slice(0, 2))
                  }
                  disabled={readOnly}
                  maxLength={2}
                  className="h-10 rounded-xl font-mono text-xs font-bold uppercase"
                  aria-invalid={Boolean(fieldErrors.country_code)}
                />
                {fieldErrors.country_code && (
                  <p className="text-xs font-semibold text-rose-600">
                    {fieldErrors.country_code}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          {/* Card 2: Coordinates, Geo-fence & Map */}
          <fieldset className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                <MapPin className="size-4" />
              </span>
              <legend className="text-sm font-extrabold text-slate-900">
                Tọa độ GPS &amp; Vùng Giám sát Geo-fence
              </legend>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label
                  htmlFor={`${baseId}-lat`}
                  className="text-xs font-bold text-slate-700"
                >
                  {t("form.latitude")} <span className="text-rose-600">*</span>
                </label>
                <Input
                  id={`${baseId}-lat`}
                  inputMode="decimal"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  disabled={readOnly}
                  className="h-10 rounded-xl font-mono text-xs font-bold"
                  aria-invalid={Boolean(fieldErrors.latitude)}
                />
                {fieldErrors.latitude && (
                  <p className="text-xs font-semibold text-rose-600">
                    {fieldErrors.latitude}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={`${baseId}-lng`}
                  className="text-xs font-bold text-slate-700"
                >
                  {t("form.longitude")} <span className="text-rose-600">*</span>
                </label>
                <Input
                  id={`${baseId}-lng`}
                  inputMode="decimal"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  disabled={readOnly}
                  className="h-10 rounded-xl font-mono text-xs font-bold"
                  aria-invalid={Boolean(fieldErrors.longitude)}
                />
                {fieldErrors.longitude && (
                  <p className="text-xs font-semibold text-rose-600">
                    {fieldErrors.longitude}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={`${baseId}-radius`}
                  className="text-xs font-bold text-slate-700"
                >
                  {t("form.radiusMeters")}{" "}
                  <span className="text-rose-600">*</span>
                </label>
                <Input
                  id={`${baseId}-radius`}
                  type="number"
                  min={50}
                  max={5000}
                  value={radiusMeters}
                  onChange={(e) => setRadiusMeters(e.target.value)}
                  disabled={readOnly}
                  className="h-10 rounded-xl font-mono text-xs font-bold"
                  aria-invalid={Boolean(fieldErrors.geo_fence_radius_meters)}
                />
                {fieldErrors.geo_fence_radius_meters && (
                  <p className="text-xs font-semibold text-rose-600">
                    {fieldErrors.geo_fence_radius_meters}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold text-slate-700">
                {t("form.mapPicker")}
              </p>
              <LocationMapPicker
                latitude={Number.isFinite(parsedLat) ? parsedLat : null}
                longitude={Number.isFinite(parsedLng) ? parsedLng : null}
                radiusMeters={
                  Number.isFinite(parsedRadius) && parsedRadius > 0
                    ? parsedRadius
                    : 200
                }
                readOnly={readOnly}
                onChange={({ latitude: nextLat, longitude: nextLng }) => {
                  setLatitude(nextLat.toFixed(6));
                  setLongitude(nextLng.toFixed(6));
                }}
                className="h-72 w-full overflow-hidden rounded-xl border border-slate-200"
              />
              <p className="text-[11px] font-medium text-slate-400">
                {t("form.mapHint")}
              </p>
            </div>

            {mode === "edit" && (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-slate-800">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    disabled={readOnly}
                    className="size-4 accent-[#0F172A]"
                  />
                  <span>{t("form.isActive")}</span>
                </label>
              </div>
            )}
          </fieldset>
        </div>

        {/* Right Summary & Checklist */}
        <aside className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                  <QrCode className="size-4" />
                </span>
                <h2 className="text-sm font-extrabold text-slate-900">
                  Cấu trúc GS1 GLN-13
                </h2>
              </div>
              <span className="rounded-lg bg-blue-50 px-2.5 py-1 font-mono text-[10px] font-bold text-[#2563EB]">
                AI (414)
              </span>
            </div>

            <div className="mt-4 rounded-2xl bg-[#0F172A] p-5 text-center text-white">
              <div className="font-mono text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                GS1 AI (414) GLOBAL LOCATION NUMBER
              </div>
              <div className="mt-2 font-mono text-lg font-extrabold tracking-wider text-white">
                (414) {formatGln(gln || `${gcp}000025`)}
              </div>
              <div className="mt-2 text-[11px] font-medium text-blue-300">
                Geo-fence: {radiusValid ? Math.round(parsedRadius) : 200}m ·
                WGS-84
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                <ClipboardCheck className="size-4" />
              </span>
              <h2 className="text-sm font-extrabold text-slate-900">
                Kiểm tra Ràng buộc Nghiệp vụ
              </h2>
            </div>

            <ul className="space-y-2.5 text-xs">
              {[
                {
                  label: `GLN-13 bắt đầu bằng GCP (${gcp}) & Check Digit Mod10`,
                  passed: mode === "edit" || Boolean(liveGlnCheck?.valid),
                },
                {
                  label: "Tên cơ sở, địa chỉ và tỉnh/thành đầy đủ",
                  passed: Boolean(name.trim() && address.trim() && city.trim()),
                },
                {
                  label: "Tọa độ WGS-84 hợp lệ (-90..90, -180..180)",
                  passed: coordsValid,
                },
                {
                  label: "Bán kính Geo-fence trong khoảng 50m – 5000m",
                  passed: radiusValid,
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
                    {item.passed ? "PASS" : "WAIT"}
                  </span>
                </li>
              ))}
            </ul>

            <div className="space-y-2.5 pt-2">
              {!readOnly && (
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
              )}
              <Button
                asChild
                type="button"
                variant="outline"
                className="h-10 w-full rounded-xl border-slate-200 text-xs font-bold text-slate-700"
              >
                <Link href="/catalog/locations">{t("backToList")}</Link>
              </Button>
            </div>
          </div>
        </aside>
      </form>
    </section>
  );
}
