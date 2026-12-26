"use client";

import bwipjs from "bwip-js";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  KeyRound,
  Link2,
  LocateFixed,
  MapPin,
  PackageCheck,
  Printer,
  QrCode,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  Thermometer,
  Truck,
  UserCheck,
  XCircle,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Suspense, useEffect, useId, useMemo, useRef, useState } from "react";
import { z } from "zod";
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Link, useRouter } from "@/i18n/navigation";
import { type ApiProblem, isApiError } from "@/lib/api/errors";
import {
  canAssignCarrier,
  canAssignDriver,
  canCancelShipment,
  canConfirmDelivery,
  canIssuePickupCode,
  canListDrivers,
  canPrintLogisticLabel,
  canRecallLot,
  getShipmentParties,
  hasExternalCarrier,
  type ParticipantRole,
} from "@/lib/auth/permission";
import { formatSscc, parseAndValidateSscc } from "@/lib/gs1/sscc";
import { cn } from "@/lib/utils";
import {
  formatDateTime,
  formatQuantity,
  formatTemperature,
} from "@/utils/format";
import { distanceKm } from "@/utils/geo";
import { lookupDirectoryTenant } from "../api";
import {
  useActiveDriversQuery,
  useAssignCarrierMutation,
  useAssignDriverMutation,
  useCancelShipmentMutation,
  useConfirmDeliveryMutation,
  useIssuePickupCodeMutation,
  useRecallShipmentLotMutation,
  useShipmentDetailQuery,
  useShipmentEventsQuery,
  useVerifyShipmentIntegrityMutation,
} from "../queries/queries";
import { formatShipmentCode } from "../shipment-code";
import type {
  DirectoryTenant,
  Integrity,
  PickupCode,
  Position,
  ShipmentEvent,
} from "../types";
import { useShipmentMonitoring } from "../use-shipment-monitoring";
import {
  ShipmentExposureCard,
  ShipmentRouteCard,
  ShipmentTemperatureCard,
} from "./shipment-monitoring";

const carrierSchema = z.object({
  carrierTenantCode: z.string().trim().min(2).max(32),
});

const driverSchema = z.object({
  driverUserId: z.string().min(1),
});

const reasonSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

type ActiveDialog = "delivery" | "cancel" | "recall" | null;
type DetailStep = "2" | "3" | "4";

function getEventDisplayTitle(
  eventType: string,
  tEvents: ReturnType<typeof useTranslations<"shipments.events.shipment">>,
): string {
  switch (eventType) {
    case "shipment.created":
      return tEvents("created");
    case "shipment.participant_added":
      return tEvents("participant_added");
    case "shipment.driver_assigned":
      return tEvents("driver_assigned");
    case "shipment.pickup_confirmed":
      return tEvents("pickup_confirmed");
    case "shipment.checkpoint_recorded":
      return tEvents("checkpoint_recorded");
    case "shipment.delivery_confirmed":
      return tEvents("delivery_confirmed");
    case "shipment.cancelled":
      return tEvents("cancelled");
    case "shipment.recalled":
      return tEvents("recalled");
    case "shipment.document_attached":
      return tEvents("document_attached");
    default:
      return eventType;
  }
}

export function ShipmentDetailView({ shipmentId }: { shipmentId: string }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-20 animate-pulse rounded-2xl bg-slate-100" />
          <div className="h-96 animate-pulse rounded-2xl bg-slate-100" />
        </div>
      }
    >
      <ShipmentDetailContent shipmentId={shipmentId} />
    </Suspense>
  );
}

function ShipmentDetailContent({ shipmentId }: { shipmentId: string }) {
  const { user } = useSession();
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations("shipments.detail");
  const tStatus = useTranslations("status");
  const tParty = useTranslations("party");
  const tEvents = useTranslations("shipments.events.shipment");
  const tErrors = useTranslations("errors");
  const tApp = useTranslations("app");

  const carrierInputId = useId();
  const driverSelectId = useId();
  const ssccInputId = useId();
  const cancelInputId = useId();
  const recallInputId = useId();

  const [manualStep, setManualStep] = useState<DetailStep | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const barcodeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const detailQuery = useShipmentDetailQuery(shipmentId, Boolean(user));
  const shipment = detailQuery.data;

  const eventsQuery = useShipmentEventsQuery(shipmentId, Boolean(shipment));
  const monitoring = useShipmentMonitoring(shipment);

  const assignCarrierPerm = shipment
    ? canAssignCarrier(user, shipment)
    : { allowed: false };
  const assignDriverPerm = shipment
    ? canAssignDriver(user, shipment)
    : { allowed: false };
  const issuePickupPerm = shipment
    ? canIssuePickupCode(user, shipment)
    : { allowed: false };
  const confirmDeliveryPerm = shipment
    ? canConfirmDelivery(user, shipment)
    : { allowed: false };
  const cancelPerm = shipment
    ? canCancelShipment(user, shipment)
    : { allowed: false };
  const printLabelPerm = shipment
    ? canPrintLogisticLabel(user, shipment)
    : { allowed: false };
  const recallPerm = shipment
    ? canRecallLot(user, {
        owner_tenant_id: shipment.owner_tenant_id,
        status: shipment.status === "RECALLED" ? "RECALLED" : "ACTIVE",
      })
    : { allowed: false };

  const parties = useMemo(
    () =>
      shipment
        ? getShipmentParties(user, shipment)
        : new Set<ParticipantRole>(),
    [shipment, user],
  );
  const isOwner = parties.has("OWNER");
  const isCarrier = parties.has("CARRIER");
  const isConsigneeOnly = parties.has("CONSIGNEE") && !isOwner && !isCarrier;
  const isCarrierOnly = isCarrier && !isOwner;

  const driversQuery = useActiveDriversQuery(
    Boolean(user && shipment && isCarrier && canListDrivers(user)),
  );

  const assignCarrierMutation = useAssignCarrierMutation(shipmentId);
  const assignDriverMutation = useAssignDriverMutation(shipmentId);
  const issuePickupMutation = useIssuePickupCodeMutation(shipmentId);
  const confirmDeliveryMutation = useConfirmDeliveryMutation(shipmentId);
  const cancelMutation = useCancelShipmentMutation(shipmentId);
  const recallMutation = useRecallShipmentLotMutation(shipmentId);
  const integrityMutation = useVerifyShipmentIntegrityMutation(shipmentId);

  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(null);
  const [actionProblem, setActionProblem] = useState<ApiProblem | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [carrierMode, setCarrierMode] = useState<"EXTERNAL" | "IN_HOUSE">(
    "EXTERNAL",
  );
  const [carrierCodeInput, setCarrierCodeInput] = useState("");
  const [resolvedCarrierTenant, setResolvedCarrierTenant] =
    useState<DirectoryTenant | null>(null);
  const [selectedDriverId, setSelectedDriverId] = useState("");
  const [issuedPickupCode, setIssuedPickupCode] = useState<PickupCode | null>(
    null,
  );
  const [countdownSeconds, setCountdownSeconds] = useState<number>(0);

  const [deliverySsccInput, setDeliverySsccInput] = useState("");
  const [acquiredPosition, setAcquiredPosition] = useState<Position | null>(
    null,
  );
  const [isAcquiringGps, setIsAcquiringGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const [cancelReasonInput, setCancelReasonInput] = useState("");
  const [recallReasonInput, setRecallReasonInput] = useState("");
  const [integrityResult, setIntegrityResult] = useState<Integrity | null>(
    null,
  );

  // Determine active step from role, URL query param, manual selection, or shipment status
  const urlStep = searchParams.get("step");
  const activeStep: DetailStep = useMemo(() => {
    if (isConsigneeOnly) {
      return "4";
    }
    if (manualStep) {
      if (isCarrierOnly && manualStep === "3") {
        return "4";
      }
      return manualStep;
    }
    if (urlStep === "2" || urlStep === "3" || urlStep === "4") {
      if (isCarrierOnly && urlStep === "3") {
        return "4";
      }
      return urlStep;
    }
    if (!shipment) {
      return "2";
    }
    if (shipment.status === "CREATED" && !shipment.assigned_driver_id) {
      return "2";
    }
    if (shipment.status === "CREATED" && shipment.assigned_driver_id) {
      return isCarrierOnly ? "2" : "3";
    }
    return "4";
  }, [isCarrierOnly, isConsigneeOnly, manualStep, shipment, urlStep]);

  function selectStep(step: DetailStep) {
    setManualStep(step);
    setActionProblem(null);
    setActionNotice(null);
    router.replace(`/shipments/${shipmentId}?step=${step}`);
  }

  // Reset manualStep when URL searchParams change externally (e.g., from Sidebar)
  useEffect(() => {
    if (urlStep === "2" || urlStep === "3" || urlStep === "4") {
      setManualStep(null);
    }
  }, [urlStep]);

  // Pre-fill selected driver from shipment when available
  useEffect(() => {
    if (shipment?.assigned_driver_id && !selectedDriverId) {
      setSelectedDriverId(shipment.assigned_driver_id);
    }
  }, [selectedDriverId, shipment?.assigned_driver_id]);

  const shipmentSscc = shipment?.sscc;

  // Render GS1-128 Barcode on Step 3 voucher canvas
  useEffect(() => {
    if (activeStep !== "3" || !shipmentSscc || !barcodeCanvasRef.current) {
      return;
    }
    try {
      bwipjs.toCanvas(barcodeCanvasRef.current, {
        bcid: "gs1-128",
        text: `(00)${shipmentSscc}`,
        scale: 2,
        height: 14,
        includetext: false,
      });
    } catch {
      // Ignore in non-canvas environments
    }
  }, [activeStep, shipmentSscc]);

  // Countdown timer for issued 6-digit pickup code
  useEffect(() => {
    if (!issuedPickupCode) {
      return;
    }
    const expiresAtMs = new Date(issuedPickupCode.expires_at).getTime();
    let timer: ReturnType<typeof setInterval> | null = null;
    function updateCountdown() {
      const remainingSec = Math.max(
        0,
        Math.floor((expiresAtMs - Date.now()) / 1000),
      );
      setCountdownSeconds(remainingSec);
      if (remainingSec <= 0 && timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    }
    updateCountdown();
    timer = setInterval(updateCountdown, 1000);
    return () => {
      if (timer !== null) {
        clearInterval(timer);
      }
    };
  }, [issuedPickupCode]);

  function copyValue(key: string, text: string) {
    void navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  function openDialog(dialog: ActiveDialog) {
    setActionProblem(null);
    setGpsError(null);
    setActiveDialog(dialog);
  }

  function closeDialog() {
    setActiveDialog(null);
    setActionProblem(null);
  }

  async function handleLookupCarrierTenant() {
    const code = carrierCodeInput.trim().toUpperCase();
    if (!code) {
      setResolvedCarrierTenant(null);
      return;
    }
    setActionProblem(null);
    try {
      const tenant = await lookupDirectoryTenant(code);
      setResolvedCarrierTenant(tenant);
    } catch (error) {
      setResolvedCarrierTenant(null);
      if (isApiError(error)) {
        setActionProblem(error.problem);
      }
    }
  }

  async function handleAssignCarrier(e: React.FormEvent) {
    e.preventDefault();
    const parsed = carrierSchema.safeParse({
      carrierTenantCode: carrierCodeInput,
    });
    if (!parsed.success) {
      return;
    }
    const targetCode = parsed.data.carrierTenantCode.toUpperCase();
    setActionProblem(null);
    setActionNotice(null);
    try {
      await assignCarrierMutation.mutateAsync(targetCode);
      setCarrierCodeInput("");
      setResolvedCarrierTenant(null);
      setActionNotice(t("carrierAssignedNotice", { targetCode }));
    } catch (error) {
      if (isApiError(error)) {
        setActionProblem(error.problem);
      }
    }
  }

  async function handleAssignDriver(e: React.FormEvent) {
    e.preventDefault();
    const parsed = driverSchema.safeParse({ driverUserId: selectedDriverId });
    if (!parsed.success) {
      return;
    }
    setActionProblem(null);
    setActionNotice(null);
    try {
      await assignDriverMutation.mutateAsync(parsed.data.driverUserId);
      const driver = activeDrivers.find(
        (d) => d.id === parsed.data.driverUserId,
      );
      setActionNotice(
        driver
          ? t("driverAssignedNotice", {
              fullName: driver.full_name,
              driverEmail: driver.email,
            })
          : t("driverAssignedNoticeShort"),
      );
    } catch (error) {
      if (isApiError(error)) {
        setActionProblem(error.problem);
      }
    }
  }

  async function handleIssuePickupCode() {
    setActionProblem(null);
    try {
      const code = await issuePickupMutation.mutateAsync();
      setIssuedPickupCode(code);
    } catch (error) {
      if (isApiError(error)) {
        setActionProblem(error.problem);
      }
    }
  }

  function acquireGeolocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError(t("locationDenied"));
      return;
    }
    setIsAcquiringGps(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setAcquiredPosition({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          accuracy_meters: Number((pos.coords.accuracy || 10).toFixed(1)),
        });
        setIsAcquiringGps(false);
      },
      () => {
        setGpsError(t("locationDenied"));
        setIsAcquiringGps(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10_000,
        maximumAge: 0,
      },
    );
  }

  async function handleConfirmDelivery(e: React.FormEvent) {
    e.preventDefault();
    if (!acquiredPosition) {
      setGpsError(t("locationDenied"));
      return;
    }
    const ssccCheck = parseAndValidateSscc(deliverySsccInput);
    if (!ssccCheck.valid) {
      setActionProblem({
        type: "about:blank",
        title: "Unprocessable Content",
        status: 422,
        code: "INVALID_GS1_IDENTIFIER",
        errors: [
          {
            field: "sscc",
            code: ssccCheck.code,
            message: tErrors(`field.${ssccCheck.code}`),
          },
        ],
      });
      return;
    }
    setActionProblem(null);
    try {
      await confirmDeliveryMutation.mutateAsync({
        sscc: ssccCheck.normalized,
        position: acquiredPosition,
      });
      setDeliverySsccInput("");
      closeDialog();
    } catch (error) {
      if (isApiError(error)) {
        setActionProblem(error.problem);
      }
    }
  }

  async function handleCancelShipment(e: React.FormEvent) {
    e.preventDefault();
    const parsed = reasonSchema.safeParse({ reason: cancelReasonInput });
    if (!parsed.success) {
      return;
    }
    setActionProblem(null);
    try {
      await cancelMutation.mutateAsync(parsed.data.reason);
      setCancelReasonInput("");
      closeDialog();
    } catch (error) {
      if (isApiError(error)) {
        setActionProblem(error.problem);
      }
    }
  }

  async function handleRecallLot(e: React.FormEvent) {
    e.preventDefault();
    if (!shipment) return;
    const parsed = reasonSchema.safeParse({ reason: recallReasonInput });
    if (!parsed.success) {
      return;
    }
    setActionProblem(null);
    try {
      await recallMutation.mutateAsync({
        lotId: shipment.lot.id,
        reason: parsed.data.reason,
      });
      setRecallReasonInput("");
      closeDialog();
    } catch (error) {
      if (isApiError(error)) {
        setActionProblem(error.problem);
      }
    }
  }

  async function handleVerifyIntegrity() {
    setActionProblem(null);
    try {
      const result = await integrityMutation.mutateAsync();
      setIntegrityResult(result);
    } catch (error) {
      if (isApiError(error)) {
        setActionProblem(error.problem);
      }
    }
  }

  if (detailQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-20 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-32 animate-pulse rounded-2xl bg-slate-100" />
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="h-80 animate-pulse rounded-2xl bg-slate-100" />
          <div className="h-80 animate-pulse rounded-2xl bg-slate-100" />
        </div>
      </div>
    );
  }

  if (detailQuery.error || !shipment) {
    const problem = isApiError(detailQuery.error)
      ? detailQuery.error.problem
      : null;
    return (
      <div className="space-y-4">
        <Link
          href="/shipments"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="size-3.5" />
          {t("backToList")}
        </Link>
        <ProblemBanner problem={problem} />
      </div>
    );
  }

  const events = eventsQuery.data?.items ?? [];

  const shortShipmentCode = formatShipmentCode(shipment);
  const routeKm = distanceKm(shipment.origin, shipment.destination).toFixed(1);

  const ownerParticipant = shipment.participants.find(
    (p) => p.role === "OWNER",
  );
  const carrierParticipant =
    shipment.participants.find((p) => p.role === "CARRIER") ?? ownerParticipant;
  const consigneeParticipant = shipment.participants.find(
    (p) => p.role === "CONSIGNEE",
  );

  const activeDrivers = driversQuery.data?.items ?? [];
  const selectedDriverObj = activeDrivers.find(
    (d) => d.id === (selectedDriverId || shipment.assigned_driver_id),
  );
  const assignedDriverObj = activeDrivers.find(
    (d) => d.id === shipment.assigned_driver_id,
  );
  // Every participant gets the driver's name from the shipment; the carrier's own driver list is only a fallback.
  const assignedDriverName =
    shipment.assigned_driver_name ??
    assignedDriverObj?.full_name ??
    (shipment.assigned_driver_id ? t("driverAssigned") : null);
  // The card shows the driver being picked, otherwise the assigned one.
  const driverCardName =
    selectedDriverObj?.full_name ?? shipment.assigned_driver_name;

  const minTemp = shipment.product.min_temp_celsius;
  const maxTemp = shipment.product.max_temp_celsius;
  const currentTemp = monitoring.latestCelsius;
  const isTempSafe =
    currentTemp === null || (currentTemp >= minTemp && currentTemp <= maxTemp);

  const countdownMinutes = Math.floor(countdownSeconds / 60);
  const countdownRemainder = countdownSeconds % 60;
  const formattedCountdown = `${String(countdownMinutes).padStart(2, "0")}:${String(countdownRemainder).padStart(2, "0")}`;

  const codeDigits = issuedPickupCode
    ? issuedPickupCode.code.padEnd(6, "•").slice(0, 6).split("")
    : ["•", "•", "•", "•", "•", "•"];

  const pickupEvent = events.find(
    (e) => e.event_type === "shipment.pickup_confirmed",
  );
  const pickupPosition = (
    pickupEvent?.data as {
      position?: {
        latitude?: number;
        longitude?: number;
        accuracy_meters?: number;
      };
    } | null
  )?.position;

  const step2Completed =
    Boolean(shipment.assigned_driver_id) || shipment.status !== "CREATED";
  const step3Completed =
    Boolean(shipment.picked_up_at) ||
    shipment.status === "IN_TRANSIT" ||
    shipment.status === "DELIVERED";

  return (
    <section className="space-y-5 pb-10">
      {/* Top Breadcrumb & Step-Specific Action Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-400">
            <Link href="/shipments" className="hover:text-slate-700">
              {t("breadcrumb")}
            </Link>
            <span>›</span>
            <span className="font-mono font-bold text-slate-700">
              {shortShipmentCode}
            </span>
            <span>›</span>
            <span className="font-bold text-[#2563EB]">
              {activeStep === "2" && t("breadcrumbDispatch")}
              {activeStep === "3" && t("breadcrumbPickup")}
              {activeStep === "4" && t("breadcrumbJourney")}
            </span>
          </div>
          {activeStep === "3" && (
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
              {t("pickupHeading")}
            </h1>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {printLabelPerm.allowed && (
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 rounded-xl border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700"
            >
              <Link href={`/shipments/${shipment.id}/label`}>
                <Printer className="size-3.5" />
                <span>{t("printDockSlip")}</span>
              </Link>
            </Button>
          )}
          {activeStep === "3" && issuePickupPerm.allowed && (
            <Button
              type="button"
              size="sm"
              onClick={() => void handleIssuePickupCode()}
              disabled={issuePickupMutation.isPending}
              className="h-9 rounded-xl bg-[#0F172A] px-4 text-xs font-bold text-white hover:bg-[#1E293B]"
            >
              <CheckCircle2 className="size-3.5" />
              <span>{t("authorizeRelease")}</span>
            </Button>
          )}
        </div>
      </header>

      {/* Role-Aware Horizontal Stepper */}
      {isConsigneeOnly ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-200/80 bg-blue-50/50 px-5 py-4 shadow-xs">
          <div className="flex items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] text-white">
              <PackageCheck className="size-4.5" aria-hidden="true" />
            </span>
            <div>
              <div className="font-mono text-[10px] font-bold tracking-wider text-[#2563EB] uppercase">
                {t("consigneeRoleBadge")}
              </div>
              <div className="text-sm font-extrabold text-slate-900">
                {t("consigneeRoleHint")}
              </div>
            </div>
          </div>
          {confirmDeliveryPerm.allowed && (
            <Button
              type="button"
              onClick={() => openDialog("delivery")}
              className="h-10 rounded-xl bg-[#0F172A] px-4 text-xs font-bold text-white hover:bg-[#1E293B]"
            >
              <CheckCircle2 className="size-4" aria-hidden="true" />
              <span>{t("confirmDelivery")}</span>
            </Button>
          )}
        </div>
      ) : isCarrierOnly ? (
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/90 bg-white p-3 shadow-xs sm:grid-cols-2">
          <button
            type="button"
            onClick={() => selectStep("2")}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 text-left transition",
              activeStep === "2"
                ? "bg-[#0F172A] text-white shadow-xs"
                : step2Completed
                  ? "border border-blue-100 bg-blue-50/40 hover:bg-blue-50/80"
                  : "border border-slate-100 bg-slate-50/60 hover:bg-slate-100",
            )}
          >
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold",
                activeStep === "2" || step2Completed
                  ? "bg-[#2563EB] text-white"
                  : "bg-slate-200 text-slate-600",
              )}
            >
              {step2Completed && activeStep !== "2" ? (
                <Check className="size-3.5" />
              ) : (
                "1"
              )}
            </span>
            <div className="min-w-0">
              <div
                className={cn(
                  "text-[10px] font-bold tracking-wider uppercase",
                  activeStep === "2"
                    ? "text-blue-400"
                    : step2Completed
                      ? "text-[#2563EB]"
                      : "text-slate-400",
                )}
              >
                {activeStep === "2"
                  ? t("stepCarrierActive")
                  : step2Completed
                    ? t("stepDispatchDone")
                    : t("step1")}
              </div>
              <div
                className={cn(
                  "truncate text-xs font-bold",
                  activeStep === "2" ? "text-white" : "text-slate-900",
                )}
              >
                {t("stepAcceptAndAssign")}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => selectStep("4")}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 text-left transition",
              activeStep === "4"
                ? "bg-[#0F172A] text-white shadow-xs"
                : shipment.status === "DELIVERED"
                  ? "border border-blue-100 bg-blue-50/40 hover:bg-blue-50/80"
                  : "border border-slate-100 bg-slate-50/60 hover:bg-slate-100",
            )}
          >
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold",
                activeStep === "4" || shipment.status === "DELIVERED"
                  ? "bg-[#2563EB] text-white"
                  : "bg-slate-200 text-slate-600",
              )}
            >
              {shipment.status === "DELIVERED" && activeStep !== "4" ? (
                <Check className="size-3.5" />
              ) : (
                "2"
              )}
            </span>
            <div className="min-w-0">
              <div
                className={cn(
                  "text-[10px] font-bold tracking-wider uppercase",
                  activeStep === "4"
                    ? "text-blue-400"
                    : shipment.status === "DELIVERED"
                      ? "text-[#2563EB]"
                      : "text-slate-400",
                )}
              >
                {activeStep === "4"
                  ? t("stepJourneyActive")
                  : shipment.status === "DELIVERED"
                    ? t("stepJourneyDone")
                    : t("step2")}
              </div>
              <div
                className={cn(
                  "truncate text-xs font-bold",
                  activeStep === "4" ? "text-white" : "text-slate-900",
                )}
              >
                {t("stepJourney")}
              </div>
            </div>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/90 bg-white p-3 shadow-xs sm:grid-cols-4">
          {/* Step 1: Lập vận đơn (Always Complete on detail page) */}
          <Link
            href="/shipments/new"
            className="flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50/40 px-4 py-3 text-left transition hover:bg-blue-50/80"
          >
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white">
              <Check className="size-3.5" />
            </span>
            <div className="min-w-0">
              <div className="text-[10px] font-bold tracking-wider text-[#2563EB] uppercase">
                {t("step1Done")}
              </div>
              <div className="truncate text-xs font-bold text-slate-900">
                {t("stepCreate")}
              </div>
            </div>
          </Link>

          {/* Step 2: Điều phối & Tài xế */}
          <button
            type="button"
            onClick={() => selectStep("2")}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 text-left transition",
              activeStep === "2"
                ? "bg-[#0F172A] text-white shadow-xs"
                : step2Completed
                  ? "border border-blue-100 bg-blue-50/40 hover:bg-blue-50/80"
                  : "border border-slate-100 bg-slate-50/60 hover:bg-slate-100",
            )}
          >
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold",
                activeStep === "2"
                  ? "bg-[#2563EB] text-white"
                  : step2Completed
                    ? "bg-[#2563EB] text-white"
                    : "bg-slate-200 text-slate-600",
              )}
            >
              {step2Completed && activeStep !== "2" ? (
                <Check className="size-3.5" />
              ) : (
                "2"
              )}
            </span>
            <div className="min-w-0">
              <div
                className={cn(
                  "text-[10px] font-bold tracking-wider uppercase",
                  activeStep === "2"
                    ? "text-blue-400"
                    : step2Completed
                      ? "text-[#2563EB]"
                      : "text-slate-400",
                )}
              >
                {activeStep === "2"
                  ? t("step2Active")
                  : step2Completed
                    ? t("step2Done")
                    : t("step2")}
              </div>
              <div
                className={cn(
                  "truncate text-xs font-bold",
                  activeStep === "2" ? "text-white" : "text-slate-900",
                )}
              >
                {t("stepDispatch")}
              </div>
            </div>
          </button>

          {/* Step 3: Xuất kho & Pickup Dock */}
          <button
            type="button"
            onClick={() => selectStep("3")}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 text-left transition",
              activeStep === "3"
                ? "bg-[#0F172A] text-white shadow-xs"
                : step3Completed
                  ? "border border-blue-100 bg-blue-50/40 hover:bg-blue-50/80"
                  : "border border-slate-100 bg-slate-50/60 hover:bg-slate-100",
            )}
          >
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold",
                activeStep === "3"
                  ? "bg-[#2563EB] text-white"
                  : step3Completed
                    ? "bg-[#2563EB] text-white"
                    : "bg-slate-200 text-slate-600",
              )}
            >
              {step3Completed && activeStep !== "3" ? (
                <Check className="size-3.5" />
              ) : (
                "3"
              )}
            </span>
            <div className="min-w-0">
              <div
                className={cn(
                  "text-[10px] font-bold tracking-wider uppercase",
                  activeStep === "3"
                    ? "text-blue-400"
                    : step3Completed
                      ? "text-[#2563EB]"
                      : "text-slate-400",
                )}
              >
                {activeStep === "3"
                  ? t("step3Active")
                  : step3Completed
                    ? t("step3Done")
                    : t("step3")}
              </div>
              <div
                className={cn(
                  "truncate text-xs font-bold",
                  activeStep === "3" ? "text-white" : "text-slate-900",
                )}
              >
                {t("stepPickup")}
              </div>
            </div>
          </button>

          {/* Step 4: Vận chuyển & ePOD */}
          <button
            type="button"
            onClick={() => selectStep("4")}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 text-left transition",
              activeStep === "4"
                ? "bg-[#0F172A] text-white shadow-xs"
                : shipment.status === "DELIVERED"
                  ? "border border-blue-100 bg-blue-50/40 hover:bg-blue-50/80"
                  : "border border-slate-100 bg-slate-50/60 hover:bg-slate-100",
            )}
          >
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold",
                activeStep === "4"
                  ? "bg-[#2563EB] text-white"
                  : shipment.status === "DELIVERED"
                    ? "bg-[#2563EB] text-white"
                    : "bg-slate-200 text-slate-600",
              )}
            >
              {shipment.status === "DELIVERED" && activeStep !== "4" ? (
                <Check className="size-3.5" />
              ) : (
                "4"
              )}
            </span>
            <div className="min-w-0">
              <div
                className={cn(
                  "text-[10px] font-bold tracking-wider uppercase",
                  activeStep === "4"
                    ? "text-blue-400"
                    : shipment.status === "DELIVERED"
                      ? "text-[#2563EB]"
                      : "text-slate-400",
                )}
              >
                {shipment.status === "DELIVERED"
                  ? t("step4Done")
                  : activeStep === "4"
                    ? t("step4Active")
                    : t("step4")}
              </div>
              <div
                className={cn(
                  "truncate text-xs font-bold",
                  activeStep === "4" ? "text-white" : "text-slate-900",
                )}
              >
                {t("stepTransport")}
              </div>
            </div>
          </button>
        </div>
      )}

      <ProblemBanner problem={actionProblem} />

      {actionNotice && (
        <output className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-xs font-bold text-emerald-900 shadow-2xs">
          <CheckCircle2
            className="size-4 shrink-0 text-emerald-600"
            aria-hidden="true"
          />
          <span>{actionNotice}</span>
        </output>
      )}

      {/* ===================================================================== */}
      {/* STEP 2: ĐIỀU PHỐI ĐỐI TÁC & GÁN TÀI XẾ                               */}
      {/* ===================================================================== */}
      {activeStep === "2" && (
        <div className="space-y-5">
          {/* Shipment Summary Header Card */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
                  {t("shipmentHeading", { shortShipmentCode })}
                </h2>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-0.5 text-[11px] font-bold text-[#2563EB]">
                  <span className="size-1.5 rounded-full bg-[#2563EB]" />
                  <span>
                    {shipment.status === "CREATED" &&
                    !shipment.assigned_driver_id
                      ? t("statusAwaitingDispatch")
                      : shipment.status === "CREATED" &&
                          shipment.assigned_driver_id
                        ? t("statusDriverAssigned")
                        : `${shipment.status} (${tStatus(shipment.status)})`}
                  </span>
                </span>
              </div>

              <div className="inline-block rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-bold text-slate-600">
                SSCC: {shipment.sscc}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span>
                  {t("lotLabel")}{" "}
                  <strong className="font-mono text-slate-900">
                    {shipment.lot.lot_number}
                  </strong>
                </span>
                <span>•</span>
                <span>
                  {t("productLabel")}{" "}
                  <strong className="text-slate-900">
                    {shipment.product.name}
                  </strong>{" "}
                  {t("cases", {
                    quantity: formatQuantity(shipment.quantity, locale),
                  })}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-bold text-[#2563EB]">
                <Thermometer className="size-3.5" />
                <span>
                  {t("storageRange", {
                    minTemp: formatTemperature(minTemp, locale),
                    maxTemp: formatTemperature(maxTemp, locale),
                  })}
                </span>
              </div>
            </div>

            <div className="min-w-72 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs">
              <div className="space-y-2">
                <div>
                  <span className="text-slate-500">{t("originLabel")} </span>
                  <strong className="text-slate-900">
                    {shipment.origin.name}
                  </strong>
                  <div className="font-mono text-[11px] text-[#2563EB]">
                    GLN: {shipment.origin.gln}
                  </div>
                </div>
                <div className="border-t border-slate-200/70 pt-2">
                  <span className="text-slate-500">
                    {t("destinationLabel")}{" "}
                  </span>
                  <strong className="text-slate-900">
                    {shipment.destination.name}
                  </strong>
                  <div className="font-mono text-[11px] text-[#2563EB]">
                    GLN: {shipment.destination.gln}
                  </div>
                </div>
                <div className="border-t border-slate-200/70 pt-1.5 font-mono text-[11px] font-bold text-slate-500">
                  {t("distance", { routeKm })}
                </div>
              </div>
            </div>
          </div>

          {/* 2-Column Carrier & Driver Assignment */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Left Card: 1. Điều Phối Hãng Vận Tải (Carrier) */}
            <form
              onSubmit={handleAssignCarrier}
              className="flex flex-col justify-between space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
            >
              <div className="space-y-4">
                <div className="flex items-start gap-3 border-b border-slate-100 pb-3.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                    <Truck className="size-4.5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      {t("carrierSection")}
                    </h3>
                    <p className="text-xs font-medium text-slate-400">
                      {t("carrierSectionHint")}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                    {t("transportMode")}
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setCarrierMode("EXTERNAL")}
                      className={cn(
                        "cursor-pointer rounded-xl border p-3 text-left transition",
                        carrierMode === "EXTERNAL" ||
                          hasExternalCarrier(shipment)
                          ? "border-[#2563EB] bg-blue-50/40"
                          : "border-slate-200 bg-white hover:bg-slate-50",
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900">
                          {t("externalCarrier")}
                        </span>
                        <span
                          className={cn(
                            "size-3.5 rounded-full border",
                            carrierMode === "EXTERNAL"
                              ? "border-[#2563EB] bg-[#2563EB]"
                              : "border-slate-300",
                          )}
                        />
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {t("externalCarrierHint")}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCarrierMode("IN_HOUSE")}
                      disabled={hasExternalCarrier(shipment)}
                      className={cn(
                        "cursor-pointer rounded-xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50",
                        carrierMode === "IN_HOUSE" &&
                          !hasExternalCarrier(shipment)
                          ? "border-[#2563EB] bg-blue-50/40"
                          : "border-slate-200 bg-white hover:bg-slate-50",
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900">
                          {t("internalFleet")}
                        </span>
                        <span
                          className={cn(
                            "size-3.5 rounded-full border",
                            carrierMode === "IN_HOUSE" &&
                              !hasExternalCarrier(shipment)
                              ? "border-[#2563EB] bg-[#2563EB]"
                              : "border-slate-300",
                          )}
                        />
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {t("internalFleetHint", {
                          tenantCode: ownerParticipant?.tenant_code ?? "OWNER",
                        })}
                      </div>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor={carrierInputId}
                    className="text-xs font-bold text-slate-700"
                  >
                    {t("carrierCodeLabel")}
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-slate-400" />
                      <Input
                        id={carrierInputId}
                        value={carrierCodeInput}
                        onChange={(e) => {
                          setCarrierCodeInput(e.target.value.toUpperCase());
                          setResolvedCarrierTenant(null);
                        }}
                        disabled={!assignCarrierPerm.allowed}
                        placeholder={
                          carrierParticipant?.tenant_code ?? "MEKONG_LOGISTICS"
                        }
                        className="h-10 rounded-xl pl-9 font-mono text-xs font-bold uppercase"
                      />
                    </div>
                    <Button
                      type="button"
                      onClick={() => void handleLookupCarrierTenant()}
                      disabled={
                        !carrierCodeInput.trim() || !assignCarrierPerm.allowed
                      }
                      className="h-10 rounded-xl bg-[#0F172A] px-4 text-xs font-bold text-white hover:bg-[#1E293B]"
                    >
                      {t("lookUp")}
                    </Button>
                  </div>
                </div>

                {/* Resolved or Current Carrier Info Box */}
                {(resolvedCarrierTenant || carrierParticipant) && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#2563EB] shadow-2xs">
                          <Truck className="size-4" />
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-extrabold text-slate-900">
                              {resolvedCarrierTenant?.legal_name ??
                                carrierParticipant?.legal_name}
                            </span>
                            <span className="rounded bg-blue-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#2563EB]">
                              {t("active")}
                            </span>
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] font-semibold text-slate-500">
                            {t("tenantCodeLabel", {
                              resolvedCarrierTenantCode:
                                resolvedCarrierTenant?.code ??
                                carrierParticipant?.tenant_code ??
                                "—",
                            })}
                          </div>
                        </div>
                      </div>
                      <CheckCircle2 className="size-4.5 text-[#2563EB]" />
                    </div>
                  </div>
                )}
              </div>

              {hasExternalCarrier(shipment) ? (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="size-4 text-emerald-600" />
                  <span>
                    {t("assignedTo", {
                      tenantCode: carrierParticipant?.tenant_code ?? "CARRIER",
                    })}
                  </span>
                </div>
              ) : (
                <Button
                  type="submit"
                  disabled={
                    !assignCarrierPerm.allowed ||
                    !carrierCodeInput.trim() ||
                    assignCarrierMutation.isPending
                  }
                  className="h-10 w-full rounded-xl bg-[#0F172A] text-xs font-bold text-white hover:bg-[#1E293B]"
                >
                  <CheckCircle2 className="size-4" />
                  <span>
                    {assignCarrierMutation.isPending
                      ? tApp("saving")
                      : t("assignCarrierSubmit")}
                  </span>
                </Button>
              )}
            </form>

            {/* Right Card: 2. Phân Bổ & Gán Tài Xế (Driver) */}
            <form
              onSubmit={handleAssignDriver}
              className="flex flex-col justify-between space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
            >
              <div className="space-y-4">
                <div className="flex items-start gap-3 border-b border-slate-100 pb-3.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                    <UserCheck className="size-4.5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      {t("driverSection")}
                    </h3>
                    <p className="text-xs font-medium text-slate-400">
                      {t("driverSectionHint")}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs">
                  <div>
                    <span className="text-slate-500">
                      {t("managingCompany")}{" "}
                    </span>
                    <strong className="font-mono text-slate-900">
                      {carrierParticipant?.tenant_code ?? "—"}
                    </strong>
                  </div>
                  <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#2563EB]">
                    {t("driversAvailable", { count: activeDrivers.length })}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor={driverSelectId}
                    className="text-xs font-bold text-slate-700"
                  >
                    {t("driverInCharge")}
                  </label>
                  <Select
                    value={selectedDriverId}
                    onValueChange={setSelectedDriverId}
                    disabled={!assignDriverPerm.allowed}
                  >
                    <SelectTrigger
                      id={driverSelectId}
                      className="h-10 w-full rounded-xl text-xs font-semibold"
                    >
                      <SelectValue
                        placeholder={
                          shipment.assigned_driver_id
                            ? (assignedDriverName ?? t("driverAssigned"))
                            : t("selectDriverPlaceholder")
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {activeDrivers.map((driver) => (
                        <SelectItem
                          key={driver.id}
                          value={driver.id}
                          className="text-xs"
                        >
                          {driver.full_name} ({driver.email})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Selected Driver Real Details Card */}
                {(selectedDriverObj || shipment.assigned_driver_id) && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="flex items-start gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#0F172A] font-mono text-xs font-bold text-white">
                        {driverCardName
                          ? driverCardName
                              .split(" ")
                              .slice(-2)
                              .map((w) => w[0]?.toUpperCase() ?? "")
                              .join("")
                          : "DR"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-xs font-extrabold text-slate-900">
                            {driverCardName ?? t("driverAssigned")}
                          </span>
                          <span className="rounded bg-blue-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#2563EB]">
                            {selectedDriverObj?.is_active !== false
                              ? t("active")
                              : t("inactive")}
                          </span>
                        </div>
                        {selectedDriverObj ? (
                          <div className="mt-1 space-y-0.5 text-[11px] font-medium text-slate-500">
                            <div>Email: {selectedDriverObj.email}</div>
                            <div>
                              {t("driverContact", {
                                selectedDriverObjPhone:
                                  selectedDriverObj.phone ?? t("notProvided"),
                                role: selectedDriverObj.role,
                              })}
                            </div>
                          </div>
                        ) : (
                          <div className="mt-1 text-[11px] font-medium text-slate-500">
                            {t("driverCompany", {
                              carrierParticipantLegalName:
                                carrierParticipant?.legal_name ??
                                carrierParticipant?.tenant_code ??
                                "—",
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 border-t border-slate-200/70 pt-2.5 text-[11px] text-slate-600">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-700 uppercase">
                          {t("requiredRange")}
                        </span>
                        <span className="font-mono font-bold text-[#2563EB]">
                          {formatTemperature(minTemp, locale)} –{" "}
                          {formatTemperature(maxTemp, locale)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {!assignDriverPerm.allowed &&
              isOwner &&
              hasExternalCarrier(shipment) ? (
                <div
                  className={cn(
                    "flex items-start gap-2.5 rounded-xl border p-3.5 text-xs font-semibold",
                    shipment.assigned_driver_id
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-amber-200 bg-amber-50 text-amber-900",
                  )}
                >
                  {shipment.assigned_driver_id ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                  ) : (
                    <Clock className="mt-0.5 size-4 shrink-0 text-amber-600" />
                  )}
                  <span>
                    {shipment.assigned_driver_id
                      ? t("carrierDriverReady", {
                          tenantCode:
                            carrierParticipant?.tenant_code ??
                            t("carrierPartner"),
                        })
                      : t("carrierDriverPending", {
                          tenantCode:
                            carrierParticipant?.tenant_code ??
                            t("carrierPartnerInline"),
                        })}
                  </span>
                </div>
              ) : (
                <Button
                  type="submit"
                  disabled={
                    !assignDriverPerm.allowed ||
                    !selectedDriverId ||
                    assignDriverMutation.isPending ||
                    (Boolean(shipment.assigned_driver_id) &&
                      selectedDriverId === shipment.assigned_driver_id)
                  }
                  className={cn(
                    "h-10 w-full rounded-xl text-xs font-bold text-white",
                    shipment.assigned_driver_id &&
                      selectedDriverId === shipment.assigned_driver_id
                      ? "bg-emerald-600 opacity-100! hover:bg-emerald-600"
                      : "bg-[#2563EB] hover:bg-[#1D4ED8]",
                  )}
                >
                  {shipment.assigned_driver_id &&
                  selectedDriverId === shipment.assigned_driver_id ? (
                    <>
                      <CheckCircle2 className="size-4" />
                      <span>{t("driverAssignedToShipment")}</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="size-4" />
                      <span>
                        {assignDriverMutation.isPending
                          ? tApp("saving")
                          : shipment.assigned_driver_id
                            ? t("changeDriver")
                            : t("assignDriver")}
                      </span>
                    </>
                  )}
                </Button>
              )}
            </form>
          </div>

          {/* Bottom Table: Bảng Đối Tác Tham Gia Vận Đơn (Shipment Participants) */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {t("participantsTitle")}
                </h3>
                <p className="text-xs font-medium text-slate-400">
                  {t("participantsHint")}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  void detailQuery.refetch();
                  void eventsQuery.refetch();
                }}
                className="h-8 rounded-lg border-slate-200 text-xs font-bold"
              >
                <RefreshCw className="size-3.5" />
                <span>{t("refresh")}</span>
              </Button>
            </div>

            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50/80 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  <TableHead className="pl-6">{t("participantRole")}</TableHead>
                  <TableHead>{t("participantCompany")}</TableHead>
                  <TableHead>{t("participantCode")}</TableHead>
                  <TableHead>{t("participantPlace")}</TableHead>
                  <TableHead>{t("participantJoined")}</TableHead>
                  <TableHead className="pr-6">
                    {t("participantStatus")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shipment.participants.map((p) => {
                  const joinEvent =
                    p.role === "CARRIER"
                      ? events.find(
                          (e) => e.event_type === "shipment.participant_added",
                        )
                      : events[0];
                  const joinedAt =
                    joinEvent?.occurred_at ?? shipment.created_at;

                  return (
                    <TableRow
                      key={`${p.tenant_id}:${p.role}`}
                      className="border-b border-slate-100"
                    >
                      <TableCell className="py-3.5 pl-6">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-[10px] font-bold",
                            p.role === "CARRIER"
                              ? "bg-[#2563EB] text-white"
                              : "bg-blue-50 text-[#2563EB]",
                          )}
                        >
                          <span className="size-1.5 rounded-full bg-current" />
                          <span>{tParty(p.role)}</span>
                        </span>
                      </TableCell>

                      <TableCell className="py-3.5">
                        <div className="text-xs font-bold text-slate-900">
                          {p.legal_name}
                        </div>
                        {p.role === "OWNER" && (
                          <div className="font-mono text-[11px] text-slate-400">
                            GLN: {shipment.origin.gln}
                          </div>
                        )}
                        {p.role === "CONSIGNEE" && (
                          <div className="font-mono text-[11px] text-slate-400">
                            GLN: {shipment.destination.gln}
                          </div>
                        )}
                      </TableCell>

                      <TableCell className="py-3.5 font-mono text-xs font-bold text-slate-700">
                        {p.tenant_code}
                      </TableCell>

                      <TableCell className="py-3.5 text-xs">
                        {p.role === "OWNER" && (
                          <div>
                            <div className="font-bold text-slate-800">
                              {shipment.origin.name}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {t("originFacility")}
                            </div>
                          </div>
                        )}
                        {p.role === "CARRIER" && (
                          <div>
                            <div className="font-bold text-slate-800">
                              {assignedDriverName
                                ? t("driverSuffix", { assignedDriverName })
                                : t("noDriver")}
                            </div>
                            {assignedDriverObj && (
                              <div className="text-[11px] text-slate-400">
                                {assignedDriverObj.phone ??
                                  assignedDriverObj.email}
                              </div>
                            )}
                          </div>
                        )}
                        {p.role === "CONSIGNEE" && (
                          <div>
                            <div className="font-bold text-slate-800">
                              {shipment.destination.name}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {t("destinationFacility")}
                            </div>
                          </div>
                        )}
                        {p.role === "INSPECTOR" && (
                          <div className="font-bold text-slate-800">
                            {t("independentAuditor")}
                          </div>
                        )}
                      </TableCell>

                      <TableCell className="py-3.5 font-mono text-xs text-slate-500">
                        {formatDateTime(joinedAt, locale).display}
                      </TableCell>

                      <TableCell className="py-3.5 pr-6">
                        <span className="inline-flex rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#2563EB]">
                          {t(`participantStates.${p.role}`)}
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Step 2 Bottom Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-6 py-4 shadow-xs">
            <div>
              {cancelPerm.allowed && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => openDialog("cancel")}
                  className="text-xs font-bold text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                >
                  <XCircle className="size-4" />
                  <span>{t("cancelShipment")}</span>
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <Button
                asChild
                variant="outline"
                className="h-10 rounded-xl border-slate-200 text-xs font-bold text-slate-700"
              >
                <Link href="/shipments">{t("backToListArrow")}</Link>
              </Button>
              {isCarrierOnly ? (
                <Button
                  type="button"
                  onClick={() => selectStep("4")}
                  className="h-10 gap-2 rounded-xl bg-[#0F172A] px-5 text-xs font-bold text-white hover:bg-[#1E293B]"
                >
                  <span>{t("openJourney")}</span>
                  <ArrowRight className="size-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={() => selectStep("3")}
                  className="h-10 gap-2 rounded-xl bg-[#0F172A] px-5 text-xs font-bold text-white hover:bg-[#1E293B]"
                >
                  <span>{t("openPickup")}</span>
                  <ArrowRight className="size-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* STEP 3: BÀN GIAO CỬA XUẤT DOCK & CẤP MÃ PICKUP CODE                   */}
      {/* ===================================================================== */}
      {activeStep === "3" && (
        <div className="space-y-5">
          {!shipment.assigned_driver_id && shipment.status === "CREATED" && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50/90 px-5 py-4 text-xs text-amber-950"
            >
              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 size-4.5 shrink-0 text-amber-600" />
                <div className="space-y-0.5">
                  <p className="font-extrabold">{t("pickupBlockedTitle")}</p>
                  <p className="font-medium text-amber-900">
                    {hasExternalCarrier(shipment)
                      ? t("pickupBlockedCarrier", {
                          tenantCode:
                            carrierParticipant?.tenant_code ??
                            t("carrierPartnerInline"),
                        })
                      : t("pickupBlockedInternal")}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void detailQuery.refetch()}
                disabled={detailQuery.isFetching}
                className="h-9 rounded-xl border-amber-300 bg-white px-3.5 text-xs font-bold text-amber-900 hover:bg-amber-100/60"
              >
                <RefreshCw
                  className={cn(
                    "size-3.5",
                    detailQuery.isFetching && "animate-spin",
                  )}
                />
                <span>{t("refreshStatus")}</span>
              </Button>
            </div>
          )}
          {/* Dark Navy 3-Column Summary Banner */}
          <div className="grid grid-cols-1 gap-4 rounded-2xl bg-[#0F172A] p-5 text-white shadow-sm lg:grid-cols-3">
            <div className="space-y-1.5 border-b border-slate-800 pb-4 lg:border-r lg:border-b-0 lg:pr-4 lg:pb-0">
              <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                {t("palletSscc")}
              </div>
              <div className="font-mono text-base font-extrabold tracking-wide text-white">
                (00) {formatSscc(shipment.sscc)}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-300">
                <QrCode className="size-3.5 text-blue-400" />
                <span>
                  {t("palletSummary", {
                    lotNumber: shipment.lot.lot_number,
                    quantity: formatQuantity(shipment.quantity, locale),
                    productName: shipment.product.name,
                  })}
                </span>
              </div>
            </div>

            <div className="space-y-1.5 border-b border-slate-800 pb-4 lg:border-r lg:border-b-0 lg:px-2 lg:pb-0">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  {t("pickupPlace")}
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                <MapPin className="size-4 text-blue-400" />
                <span>{shipment.origin.name}</span>
              </div>
              <div className="font-mono text-xs text-slate-400">
                {t("geofenceSummary", {
                  originGln: shipment.origin.gln,
                  geoFenceRadiusMeters: shipment.origin.geo_fence_radius_meters,
                })}
              </div>
            </div>

            <div className="space-y-1.5 lg:pl-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  {t("vehicleAndDriver")}
                </span>
                <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                  {shipment.assigned_driver_id
                    ? t("identified")
                    : t("notAssigned")}
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                <Truck className="size-4 text-blue-400" />
                <span>{assignedDriverName ?? t("noDriver")}</span>
              </div>
              <div className="text-xs text-slate-400">
                {carrierParticipant?.legal_name} (
                {carrierParticipant?.tenant_code})
                {assignedDriverObj?.phone
                  ? ` ${t("driverPhoneSuffix", { assignedDriverObjPhone: assignedDriverObj.phone })}`
                  : ""}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column (7 cols): Pickup Code Generator & Driver Telemetry Log */}
            <div className="space-y-5 lg:col-span-7">
              {/* Card 1: TRÌNH TẠO & HIỂN THỊ MÃ LẤY HÀNG */}
              <div className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
                <div className="flex items-center gap-2 text-xs font-extrabold tracking-wider text-slate-800 uppercase">
                  <span className="size-2.5 rounded-full bg-[#2563EB]" />
                  <span>{t("pickupCodePanel")}</span>
                </div>

                <div className="rounded-2xl border border-blue-200/80 bg-blue-50/40 p-6 text-center">
                  <div className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                    {t("pickupCodeCaption")}
                  </div>

                  {/* 6 OTP Digit Boxes */}
                  <div className="my-5 flex justify-center gap-2.5 sm:gap-3">
                    {codeDigits.map((digit, index) => (
                      <span
                        // biome-ignore lint/suspicious/noArrayIndexKey: Fixed 6-digit display slots
                        key={index}
                        className="flex h-14 w-11 items-center justify-center rounded-xl border border-blue-200 bg-white font-mono text-2xl font-extrabold text-[#0F172A] shadow-2xs sm:h-16 sm:w-13"
                      >
                        {digit}
                      </span>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!issuedPickupCode}
                      onClick={() => {
                        if (issuedPickupCode) {
                          copyValue("otp", issuedPickupCode.code);
                        }
                      }}
                      className="h-9 rounded-xl border-slate-200 bg-white text-xs font-bold text-slate-700"
                    >
                      {copiedKey === "otp" ? (
                        <Check className="size-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="size-3.5" />
                      )}
                      <span>
                        {copiedKey === "otp" ? t("copied") : t("copyCode")}
                      </span>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        void detailQuery.refetch();
                        void eventsQuery.refetch();
                      }}
                      className="h-9 rounded-xl border-slate-200 bg-white text-xs font-bold text-slate-700"
                    >
                      <RefreshCw className="size-3.5" />
                      <span>{t("refreshScreen")}</span>
                    </Button>
                  </div>

                  {/* Validity & Attempts Boxes */}
                  <div className="mt-5 grid grid-cols-1 gap-3 text-left sm:grid-cols-2">
                    <div className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5">
                      <Clock className="size-5 shrink-0 text-[#2563EB]" />
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase">
                          {t("validity")}
                        </div>
                        <div className="font-mono text-base font-extrabold text-slate-900">
                          {issuedPickupCode ? formattedCountdown : "15:00"}
                        </div>
                        <div className="text-[10px] font-medium text-slate-400">
                          {issuedPickupCode
                            ? t("expiresAt", {
                                expiresAt: formatDateTime(
                                  issuedPickupCode.expires_at,
                                  locale,
                                ).display,
                              })
                            : t("validityHint")}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-3.5">
                      <ShieldCheck className="size-5 shrink-0 text-[#2563EB]" />
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase">
                          {t("attemptsTitle")}
                        </div>
                        <div className="font-mono text-base font-extrabold text-slate-900">
                          {t("attemptsAllowed", {
                            attemptsAllowed:
                              issuedPickupCode?.attempts_allowed ?? 5,
                          })}
                        </div>
                        <div className="text-[10px] font-medium text-slate-400">
                          {t("attemptsHint")}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Security Rule Notice */}
                <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-4 text-xs leading-relaxed text-slate-600">
                  <div className="font-bold text-slate-900">
                    {t("pickupRulesTitle")}
                  </div>
                  <p className="mt-1">
                    {t.rich("pickupRules", {
                      code: (chunks) => (
                        <code className="font-mono font-bold">{chunks}</code>
                      ),
                    })}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <div className="text-xs font-medium text-slate-500">
                    {t("operator")}{" "}
                    <strong className="text-slate-900">
                      {user?.full_name}
                    </strong>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      onClick={() => void handleIssuePickupCode()}
                      disabled={
                        !issuePickupPerm.allowed ||
                        issuePickupMutation.isPending
                      }
                      className="h-10 rounded-xl bg-rose-700 px-4 text-xs font-bold text-white hover:bg-rose-800"
                    >
                      <KeyRound className="size-3.5" />
                      <span>
                        {issuedPickupCode
                          ? t("issueNewCode")
                          : t("issuePickupCode")}
                      </span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => selectStep("4")}
                      className="h-10 gap-1.5 rounded-xl border-slate-200 text-xs font-bold"
                    >
                      <span>{t("goToStep4")}</span>
                      <ArrowRight className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </div>

              {/* Card 2: Nhật Ký Tương Tác Tài Xế (Driver PWA Telemetry) */}
              <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
                <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                  <Radio className="size-4 text-[#2563EB]" />
                  <span>{t("driverActivity")}</span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">
                      {t("checkSscc")}
                    </div>
                    <div
                      className={cn(
                        "mt-1 text-xs font-extrabold",
                        shipment.picked_up_at
                          ? "text-[#2563EB]"
                          : "text-slate-700",
                      )}
                    >
                      {shipment.picked_up_at
                        ? t("ssccMatched")
                        : t("ssccPending")}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">
                      {t("checkCode")}
                    </div>
                    <div
                      className={cn(
                        "mt-1 font-mono text-xs font-extrabold",
                        shipment.picked_up_at
                          ? "text-emerald-600"
                          : "text-slate-700",
                      )}
                    >
                      {shipment.picked_up_at
                        ? t("codeVerified")
                        : issuedPickupCode
                          ? t("codePending", {
                              issuedPickupCodeCode: issuedPickupCode.code,
                            })
                          : t("codeNotIssued")}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">
                      {t("checkGps")}
                    </div>
                    <div className="mt-1 font-mono text-[11px] font-bold text-slate-800">
                      {pickupPosition?.latitude !== undefined &&
                      pickupPosition?.longitude !== undefined
                        ? `${pickupPosition.latitude}, ${pickupPosition.longitude}`
                        : `${shipment.origin.latitude}, ${shipment.origin.longitude}`}
                    </div>
                  </div>
                </div>

                {/* Real Event Log Console */}
                <div className="space-y-1.5 rounded-xl bg-[#0F172A] p-4 font-mono text-[11px] leading-relaxed text-slate-300">
                  {events.map((evt) => (
                    <div key={evt.event_id}>
                      <span className="text-slate-500">
                        [{evt.occurred_at.slice(11, 19)} UTC]
                      </span>{" "}
                      <span className="font-bold text-blue-400">
                        {evt.event_type}
                      </span>
                      : seq #{evt.sequence} · status={evt.subject.status} ·
                      hash={evt.event_hash.slice(0, 12)}...
                    </div>
                  ))}
                  {!shipment.picked_up_at && (
                    <div className="text-amber-300">
                      {t("waitingForDriver", {
                        originName: shipment.origin.name,
                        originGln: shipment.origin.gln,
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column (5 cols): Phiếu Bàn Giao Cửa Dock Xuất */}
            <aside className="space-y-5 lg:col-span-5">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                    <FileText className="size-4 text-[#2563EB]" />
                    <span>{t("dockSlip")}</span>
                  </div>
                  <span className="font-mono text-[10px] font-bold text-slate-400">
                    SSCC-{shipment.sscc.slice(-6)}
                  </span>
                </div>

                <div className="mt-4 flex items-start justify-between gap-3 border-b border-dashed border-slate-200 pb-4">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 uppercase">
                      {t("dockSlipTitle")}
                    </h3>
                    <div className="text-[11px] font-medium text-slate-400">
                      {t("dockSlipSubtitle")}
                    </div>
                    <div className="mt-1 text-xs font-bold text-[#2563EB]">
                      {t("company", {
                        ownerParticipantLegalName:
                          ownerParticipant?.legal_name ?? "—",
                      })}
                    </div>
                  </div>
                  <div className="flex flex-col items-center rounded-lg border border-slate-200 bg-white p-2">
                    <canvas
                      ref={barcodeCanvasRef}
                      className="h-10 max-w-28"
                      aria-label={`GS1-128 ${shipment.sscc}`}
                    />
                    <span className="mt-1 font-mono text-[9px] font-bold text-slate-400">
                      {t("scanToVerify")}
                    </span>
                  </div>
                </div>

                <dl className="mt-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">{t("shipmentNumber")}</dt>
                    <dd className="font-mono font-bold text-slate-900">
                      {shortShipmentCode}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">
                      {t("originFacilityLabel")}
                    </dt>
                    <dd className="font-bold text-slate-900">
                      {shipment.origin.name}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">{t("carrierLabel")}</dt>
                    <dd className="font-mono font-bold text-slate-900">
                      {carrierParticipant?.tenant_code}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">{t("createdAtLabel")}</dt>
                    <dd className="font-mono font-bold text-slate-900">
                      {formatDateTime(shipment.created_at, locale).display}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-4">
                  <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                    {t("releaseChecks")}
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs">
                    <div className="flex items-center gap-2.5">
                      <Snowflake className="size-4 text-[#2563EB]" />
                      <div>
                        <div className="font-bold text-slate-900">
                          {t("storageTemperature")}{" "}
                          {currentTemp !== null
                            ? formatTemperature(currentTemp, locale)
                            : `${formatTemperature(minTemp, locale)} – ${formatTemperature(maxTemp, locale)}`}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {t("requiredBetween", {
                            minTemp: formatTemperature(minTemp, locale),
                            maxTemp: formatTemperature(maxTemp, locale),
                          })}
                        </div>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded px-2 py-0.5 text-[10px] font-bold",
                        currentTemp === null
                          ? "bg-slate-200 text-slate-600"
                          : isTempSafe
                            ? "bg-blue-50 text-[#2563EB]"
                            : "bg-rose-50 text-rose-700",
                      )}
                    >
                      {currentTemp === null
                        ? t("checkNoReading")
                        : isTempSafe
                          ? t("checkInRange")
                          : t("checkOutOfRange")}
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs">
                    <div className="flex items-center gap-2.5">
                      <LocateFixed className="size-4 text-[#2563EB]" />
                      <div>
                        <div className="font-bold text-slate-900">
                          {t("geofenceCheck", {
                            geoFenceRadiusMeters:
                              shipment.origin.geo_fence_radius_meters,
                          })}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {shipment.origin.name} (GLN {shipment.origin.gln})
                        </div>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded px-2 py-0.5 text-[10px] font-bold",
                        shipment.picked_up_at
                          ? "bg-blue-50 text-[#2563EB]"
                          : "bg-slate-200 text-slate-600",
                      )}
                    >
                      {shipment.picked_up_at
                        ? t("checkPositionDone")
                        : t("checkPositionPending")}
                    </span>
                  </div>
                </div>

                {/* Signatures */}
                <div className="mt-5 grid grid-cols-2 gap-3 text-center text-xs">
                  <div className="rounded-xl border border-dashed border-slate-200 p-3">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">
                      {t("handedOverBy")}
                    </div>
                    <div className="mt-2 font-extrabold text-[#2563EB]">
                      {user?.full_name}
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-400">
                      {ownerParticipant?.tenant_code}
                    </div>
                  </div>

                  <div className="rounded-xl border border-dashed border-slate-200 p-3">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">
                      {t("receivedBy")}
                    </div>
                    <div className="mt-2 font-extrabold text-[#2563EB]">
                      {assignedDriverName ?? t("noDriver")}
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-400">
                      {carrierParticipant?.tenant_code}
                    </div>
                  </div>
                </div>

                <Button
                  asChild
                  className="mt-5 h-10 w-full rounded-xl bg-[#0F172A] text-xs font-bold text-white hover:bg-[#1E293B]"
                >
                  <Link href={`/shipments/${shipment.id}/label`}>
                    <Printer className="size-4" />
                    <span>{t("printDockSlip")}</span>
                  </Link>
                </Button>
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* STEP 4: HÀNH TRÌNH VẬN CHUYỂN & KIỂM ĐỊNH HASH CHAIN                   */}
      {/* ===================================================================== */}
      {activeStep === "4" && (
        <div className="space-y-5">
          {/* Shipment Header Card */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
                  {t("shipmentHeading", { shortShipmentCode })}
                </h2>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-bold",
                    shipment.status === "IN_TRANSIT"
                      ? "border-blue-200 bg-blue-50 text-[#2563EB]"
                      : shipment.status === "DELIVERED"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : shipment.status === "RECALLED"
                          ? "border-rose-200 bg-rose-50 text-rose-700"
                          : "border-slate-200 bg-slate-100 text-slate-700",
                  )}
                >
                  <span className="size-1.5 rounded-full bg-current" />
                  <span>
                    {shipment.status === "IN_TRANSIT"
                      ? t("statusOnTheWay")
                      : tStatus(shipment.status).toUpperCase()}
                  </span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span>
                  SSCC-18:{" "}
                  <strong className="font-mono text-slate-900">
                    {shipment.sscc}
                  </strong>
                </span>
                <span>
                  {t("lotLabel")}{" "}
                  <strong className="font-mono text-slate-900">
                    {shipment.lot.lot_number}
                  </strong>{" "}
                  ({formatQuantity(shipment.quantity, locale)}{" "}
                  {shipment.product.name})
                </span>
              </div>

              <div className="text-xs text-slate-600">
                {t("carrierLabel")}{" "}
                <strong className="text-slate-900">
                  {carrierParticipant?.legal_name} (
                  {carrierParticipant?.tenant_code})
                </strong>
                {assignedDriverName
                  ? ` ${t("driverSuffixInline", { assignedDriverName })}`
                  : ""}
              </div>
            </div>

            {/* Temperature Box */}
            <div className="flex items-center gap-3.5 rounded-2xl border border-blue-200/80 bg-blue-50/40 px-5 py-3.5">
              <span className="flex size-10 items-center justify-center rounded-xl bg-blue-100/80 text-[#2563EB]">
                <Thermometer className="size-5" />
              </span>
              <div>
                <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                  <span>{t("vehicleTemperature")}</span>
                  <span
                    className={cn(
                      "size-2 rounded-full",
                      isTempSafe ? "bg-[#2563EB]" : "bg-rose-600",
                    )}
                  />
                </div>
                <div
                  className={cn(
                    "font-mono text-xl font-extrabold",
                    isTempSafe ? "text-[#2563EB]" : "text-rose-600",
                  )}
                >
                  {currentTemp !== null
                    ? formatTemperature(currentTemp, locale)
                    : `${formatTemperature(minTemp, locale)} ~ ${formatTemperature(maxTemp, locale)}`}
                </div>
                <div className="text-[11px] font-medium text-slate-400">
                  {t("allowedRange", {
                    minTemp: formatTemperature(minTemp, locale),
                    maxTemp: formatTemperature(maxTemp, locale),
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column (7 cols): Nhật Ký Sự Kiện & Kiểm Định Hash Chain */}
            <div className="space-y-4 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                  <Link2 className="size-4 text-[#2563EB]" />
                  <span>{t("eventLog")}</span>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handleVerifyIntegrity()}
                  disabled={integrityMutation.isPending}
                  className="h-8 rounded-xl border-blue-200 bg-blue-50/60 text-xs font-bold text-[#2563EB] hover:bg-blue-100/70"
                >
                  <ShieldCheck className="size-3.5" />
                  <span>
                    {integrityMutation.isPending
                      ? t("verifyingIntegrity")
                      : t("verifyIntegrity")}
                  </span>
                </Button>
              </div>

              {/* Cryptographic Integrity Verification Result Banner */}
              {integrityResult && (
                <div
                  className={cn(
                    "rounded-2xl border p-4 text-xs",
                    integrityResult.valid
                      ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
                      : "border-rose-300 bg-rose-50 text-rose-950",
                  )}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className="flex items-center gap-2">
                      <ShieldCheck
                        className={cn(
                          "size-4",
                          integrityResult.valid
                            ? "text-emerald-600"
                            : "text-rose-600",
                        )}
                      />
                      <span>
                        {integrityResult.valid
                          ? t("integrityOk")
                          : t("integrityBroken", {
                              firstInvalidSequence:
                                integrityResult.first_invalid_sequence ?? 0,
                            })}
                      </span>
                    </span>
                    <span className="font-mono">
                      {t("eventCount", {
                        eventCount: integrityResult.event_count,
                      })}
                    </span>
                  </div>
                  {integrityResult.head_hash && (
                    <div className="mt-1.5 truncate font-mono text-[11px] text-slate-600">
                      {t("headHash", { headHash: integrityResult.head_hash })}
                    </div>
                  )}
                </div>
              )}

              {/* Vertical Event Timeline Cards */}
              <div className="space-y-3">
                {events.map((evt: ShipmentEvent, idx: number) => {
                  const seqLabel = String(evt.sequence).padStart(2, "0");
                  const isHighlight = idx === events.length - 1;
                  const payload = evt.data as Record<string, unknown>;
                  const pos = payload?.position as
                    | {
                        latitude?: number;
                        longitude?: number;
                        accuracy_meters?: number;
                      }
                    | undefined;

                  return (
                    <div
                      key={evt.event_id}
                      className={cn(
                        "rounded-2xl border bg-white p-5 shadow-xs transition",
                        isHighlight
                          ? "border-[#2563EB] ring-1 ring-[#2563EB]/20"
                          : "border-slate-200/90",
                      )}
                    >
                      <div className="flex items-start gap-3.5">
                        <span
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-extrabold",
                            isHighlight
                              ? "bg-[#2563EB] text-white"
                              : "bg-blue-50 text-[#2563EB]",
                          )}
                        >
                          {seqLabel}
                        </span>

                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-extrabold text-slate-900">
                              {getEventDisplayTitle(evt.event_type, tEvents)}
                            </h3>
                            <span className="font-mono text-[11px] font-semibold text-slate-400">
                              {formatDateTime(evt.occurred_at, locale).display}
                            </span>
                          </div>

                          <p className="text-xs leading-relaxed text-slate-600">
                            {evt.event_type === "shipment.created" &&
                              t("eventCreated", {
                                lotNumber: shipment.lot.lot_number,
                                productName: shipment.product.name,
                                originName: shipment.origin.name,
                                destinationName: shipment.destination.name,
                              })}
                            {evt.event_type === "shipment.participant_added" &&
                              t("eventCarrier", {
                                carrierParticipantLegalName:
                                  carrierParticipant?.legal_name ?? "",
                              })}
                            {evt.event_type === "shipment.driver_assigned" &&
                              t("eventDriver", {
                                driverName: String(
                                  payload?.driver_name ??
                                    assignedDriverName ??
                                    "—",
                                ),
                              })}
                            {evt.event_type === "shipment.pickup_confirmed" &&
                              t("eventPickup", {
                                originName: shipment.origin.name,
                              })}
                            {evt.event_type ===
                              "shipment.checkpoint_recorded" &&
                              t("eventCheckpoint", {
                                facilityName: String(
                                  (
                                    payload?.facility as
                                      | { name?: string }
                                      | undefined
                                  )?.name ?? "—",
                                ),
                                facilityGln: String(
                                  (
                                    payload?.facility as
                                      | { gln?: string }
                                      | undefined
                                  )?.gln ?? "—",
                                ),
                              })}
                            {evt.event_type === "shipment.delivery_confirmed" &&
                              t("eventDelivery", {
                                consigneeParticipantLegalName:
                                  consigneeParticipant?.legal_name ?? "",
                                destinationName: shipment.destination.name,
                              })}
                            {evt.event_type === "shipment.cancelled" &&
                              t("eventCancelled", {
                                reason: String(payload?.reason ?? "—"),
                              })}
                            {evt.event_type === "shipment.recalled" &&
                              t("eventRecalled", {
                                reason: String(payload?.reason ?? "—"),
                              })}
                          </p>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {evt.event_type === "shipment.created" && (
                              <>
                                <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                  GLN {shipment.origin.gln}
                                </span>
                                <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                  {t("casesUnit", {
                                    quantity: formatQuantity(
                                      shipment.quantity,
                                      locale,
                                    ),
                                  })}
                                </span>
                              </>
                            )}

                            {pos?.latitude !== undefined &&
                              pos?.longitude !== undefined && (
                                <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                  GPS: {pos.latitude}, {pos.longitude}
                                  {pos.accuracy_meters !== undefined
                                    ? ` (±${pos.accuracy_meters} m)`
                                    : ""}
                                </span>
                              )}

                            <button
                              type="button"
                              onClick={() =>
                                copyValue(evt.event_id, evt.event_hash)
                              }
                              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-blue-100 bg-blue-50/60 px-2 py-0.5 font-mono text-[10px] font-bold text-[#2563EB] hover:bg-blue-100/70"
                              title={`event_hash: ${evt.event_hash}\nprev_event_hash: ${evt.prev_event_hash}`}
                            >
                              <span>
                                SHA-256: {evt.event_hash.slice(0, 14)}...
                              </span>
                              {copiedKey === evt.event_id ? (
                                <Check className="size-3" />
                              ) : (
                                <Copy className="size-3" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Pending Step at Destination when not yet DELIVERED / CANCELLED / RECALLED */}
                {(shipment.status === "CREATED" ||
                  shipment.status === "IN_TRANSIT") && (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-5">
                    <div className="flex items-start gap-3.5">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-mono text-xs font-bold text-slate-500">
                        {String(events.length + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-bold text-slate-600">
                            {t("pendingDelivery")}
                          </h3>
                          <span className="text-[11px] font-semibold text-slate-400">
                            {t("pendingAtDestination")}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          {t("pendingDeliveryHint", {
                            destinationName: shipment.destination.name,
                            destinationGln: shipment.destination.gln,
                          })}
                        </p>

                        {confirmDeliveryPerm.allowed && (
                          <div className="pt-1">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => openDialog("delivery")}
                              className="h-9 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700"
                            >
                              <PackageCheck className="size-4" />
                              <span>{t("confirmDelivery")}</span>
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <ShipmentRouteCard
                shipment={shipment}
                events={events}
                monitoring={monitoring}
              />
            </div>

            {/* Right Column (5 cols): Tuyến Đường Vận Chuyển & Biểu Đồ Nhiệt Độ */}
            <aside className="space-y-5 lg:col-span-5">
              <ShipmentTemperatureCard
                shipment={shipment}
                monitoring={monitoring}
              />
              <ShipmentExposureCard monitoring={monitoring} />
              {/* Emergency Recall / Cancel Button */}
              {(recallPerm.allowed || cancelPerm.allowed) && (
                <Button
                  type="button"
                  onClick={() =>
                    openDialog(recallPerm.allowed ? "recall" : "cancel")
                  }
                  className="mt-2 h-11 w-full gap-2 rounded-xl bg-rose-700 text-xs font-extrabold text-white hover:bg-rose-800"
                >
                  <AlertTriangle className="size-4" />
                  <span>{t("recallLot")}</span>
                </Button>
              )}
            </aside>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* DIALOGS: CONFIRM DELIVERY, CANCEL SHIPMENT, EMERGENCY RECALL LOT      */}
      {/* ===================================================================== */}

      {/* Confirm Delivery Sheet */}
      <Sheet
        open={activeDialog === "delivery"}
        onOpenChange={(open) => !open && closeDialog()}
      >
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{t("confirmDeliveryTitle")}</SheetTitle>
            <SheetDescription>
              {t("confirmDeliveryDescription")}
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handleConfirmDelivery} className="space-y-4 px-4">
            <ProblemBanner problem={actionProblem} />

            <div className="space-y-1.5">
              <label htmlFor={ssccInputId} className="text-xs font-bold">
                {t("scannedSsccLabel")} *
              </label>
              <Input
                id={ssccInputId}
                inputMode="numeric"
                value={deliverySsccInput}
                onChange={(e) =>
                  setDeliverySsccInput(
                    e.target.value.replace(/\D/g, "").slice(0, 18),
                  )
                }
                placeholder={shipment.sscc}
                className="font-mono"
              />
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700">
                  {t("gpsPosition")}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={acquireGeolocation}
                  disabled={isAcquiringGps}
                >
                  <LocateFixed className="size-3.5" />
                  <span>
                    {isAcquiringGps
                      ? t("acquiringLocation")
                      : t("acquireLocation")}
                  </span>
                </Button>
              </div>
              {acquiredPosition && (
                <p className="font-mono text-emerald-700">
                  {t("locationAcquired", {
                    lat: acquiredPosition.latitude,
                    lng: acquiredPosition.longitude,
                    accuracy: acquiredPosition.accuracy_meters,
                  })}
                </p>
              )}
              {gpsError && (
                <p className="font-semibold text-rose-600">{gpsError}</p>
              )}
            </div>

            <SheetFooter className="px-0">
              <Button type="button" variant="outline" onClick={closeDialog}>
                {tApp("cancel")}
              </Button>
              <Button
                type="submit"
                disabled={confirmDeliveryMutation.isPending}
              >
                {confirmDeliveryMutation.isPending
                  ? tApp("saving")
                  : t("confirmDeliverySubmit")}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      {/* Cancel Shipment Sheet */}
      <Sheet
        open={activeDialog === "cancel"}
        onOpenChange={(open) => !open && closeDialog()}
      >
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{t("cancelShipmentTitle")}</SheetTitle>
            <SheetDescription>
              {t("cancelShipmentDescription")}
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handleCancelShipment} className="space-y-4 px-4">
            <ProblemBanner problem={actionProblem} />
            <div className="space-y-1.5">
              <label htmlFor={cancelInputId} className="text-xs font-bold">
                {t("cancelReasonLabel")} *
              </label>
              <Input
                id={cancelInputId}
                value={cancelReasonInput}
                onChange={(e) => setCancelReasonInput(e.target.value)}
                placeholder={t("cancelReasonPlaceholder")}
              />
            </div>
            <SheetFooter className="px-0">
              <Button type="button" variant="outline" onClick={closeDialog}>
                {tApp("cancel")}
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={
                  cancelReasonInput.trim().length < 3 ||
                  cancelMutation.isPending
                }
              >
                {cancelMutation.isPending
                  ? tApp("saving")
                  : t("cancelShipmentSubmit")}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      {/* Emergency Recall Lot Sheet */}
      <Sheet
        open={activeDialog === "recall"}
        onOpenChange={(open) => !open && closeDialog()}
      >
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2 text-rose-700">
              <ShieldAlert className="size-5" />
              <span>
                {t("recallTitle", { lotNumber: shipment.lot.lot_number })}
              </span>
            </SheetTitle>
            <SheetDescription>{t("recallHint")}</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleRecallLot} className="space-y-4 px-4">
            <ProblemBanner problem={actionProblem} />
            <div className="space-y-1.5">
              <label htmlFor={recallInputId} className="text-xs font-bold">
                {t("recallReasonLabel")}
              </label>
              <Input
                id={recallInputId}
                value={recallReasonInput}
                onChange={(e) => setRecallReasonInput(e.target.value)}
                placeholder={t("recallReasonPlaceholder")}
              />
            </div>
            <SheetFooter className="px-0">
              <Button type="button" variant="outline" onClick={closeDialog}>
                {tApp("cancel")}
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={
                  recallReasonInput.trim().length < 3 ||
                  recallMutation.isPending
                }
              >
                {recallMutation.isPending ? tApp("saving") : t("recallSubmit")}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </section>
  );
}
