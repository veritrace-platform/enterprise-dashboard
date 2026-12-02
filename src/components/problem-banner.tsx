"use client";

import { AlertCircle, Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { ApiProblem } from "@/lib/api/errors";
import { cn } from "@/lib/utils";

const KNOWN_ERROR_CODES = new Set([
  "VALIDATION_FAILED",
  "UNAUTHENTICATED",
  "TOKEN_EXPIRED",
  "INVALID_CREDENTIALS",
  "REFRESH_TOKEN_INVALID",
  "FORBIDDEN",
  "NOT_FOUND",
  "METHOD_NOT_ALLOWED",
  "IDENTIFIER_ALREADY_REGISTERED",
  "INVALID_STATE_TRANSITION",
  "SHIPMENT_RECALLED_LOCKED",
  "LOT_RECALLED",
  "INSUFFICIENT_STOCK",
  "SSCC_SERIAL_EXHAUSTED",
  "INVALID_GS1_IDENTIFIER",
  "SSCC_MISMATCH",
  "OUTSIDE_GEOFENCE",
  "PICKUP_CODE_INVALID",
  "PICKUP_CODE_EXPIRED",
  "PICKUP_CODE_LOCKED",
  "PAYLOAD_TOO_LARGE",
  "UNSUPPORTED_MEDIA_TYPE",
  "RATE_LIMITED",
  "INTERNAL_ERROR",
  "SERVICE_UNAVAILABLE",
]);

export function ProblemBanner({
  problem,
  className,
}: {
  problem: ApiProblem | null;
  className?: string;
}) {
  const tErrors = useTranslations("errors");
  const tApp = useTranslations("app");
  const [copied, setCopied] = useState(false);

  if (!problem) {
    return null;
  }

  const isKnown = KNOWN_ERROR_CODES.has(problem.code);
  const message = isKnown
    ? tErrors(problem.code, {
        remaining: problem.remaining_attempts ?? 0,
        distance:
          problem.distance_meters !== undefined
            ? Math.round(problem.distance_meters)
            : 0,
        allowed:
          problem.allowed_meters !== undefined
            ? Math.round(problem.allowed_meters)
            : 0,
      })
    : tErrors("INTERNAL_ERROR");

  const showTraceId =
    Boolean(problem.trace_id) &&
    (!isKnown ||
      problem.code === "INTERNAL_ERROR" ||
      problem.code === "SERVICE_UNAVAILABLE" ||
      problem.status >= 500);

  async function copyTraceId() {
    if (!problem?.trace_id) {
      return;
    }
    await navigator.clipboard.writeText(problem.trace_id).catch(() => null);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div
      role="alert"
      className={cn(
        "rounded-2xl border border-rose-200/90 bg-rose-50/80 p-4 text-xs text-rose-950 shadow-xs",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
          <AlertCircle className="size-4" />
        </span>
        <div className="flex-1 space-y-1.5 pt-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-700">
              {problem.code}
            </span>
            <p className="text-xs font-bold text-rose-900">{message}</p>
          </div>
          {showTraceId && problem.trace_id && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-rose-700">
              <span>
                {tApp("traceId")}:{" "}
                <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono font-bold">
                  {problem.trace_id}
                </code>
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={copyTraceId}
                className="h-7 rounded-lg border-rose-200 bg-white px-2.5 text-[11px] font-bold text-rose-800 hover:bg-rose-50"
              >
                {copied ? (
                  <>
                    <Check className="size-3" />
                    {tApp("copied")}
                  </>
                ) : (
                  <>
                    <Copy className="size-3" />
                    {tApp("copy")}
                  </>
                )}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
