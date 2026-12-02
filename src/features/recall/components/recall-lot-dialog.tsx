"use client";

import { AlertTriangle, ShieldAlert, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { ProblemBanner } from "@/components/problem-banner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRecallLotMutation } from "@/features/lots/queries";
import { type ApiProblem, isApiError } from "@/lib/api/errors";

export function RecallLotDialog({
  open,
  lotId,
  lotNumber,
  onClose,
  onRecalled,
}: {
  open: boolean;
  lotId: string;
  lotNumber: string;
  onClose: () => void;
  onRecalled?: (affectedShipments: number) => void;
}) {
  const t = useTranslations("lots");
  const tApp = useTranslations("app");
  const baseId = useId();
  const recallMutation = useRecallLotMutation(lotId);

  const [confirmNumber, setConfirmNumber] = useState("");
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<ApiProblem | null>(null);

  if (!open) {
    return null;
  }

  const canSubmit =
    confirmNumber.trim() === lotNumber &&
    reason.trim().length > 0 &&
    !recallMutation.isPending;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) {
      return;
    }
    setProblem(null);
    try {
      const result = await recallMutation.mutateAsync({
        reason: reason.trim(),
      });
      setConfirmNumber("");
      setReason("");
      onRecalled?.(result.affected_shipment_count);
      onClose();
    } catch (error) {
      if (isApiError(error)) {
        setProblem(error.problem);
      }
    }
  }

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={`${baseId}-title`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border-2 border-rose-600 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-rose-100 bg-rose-50/70 px-6 py-4">
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-xs">
              <ShieldAlert className="size-5" />
            </span>
            <div>
              <span className="font-mono text-[10px] font-bold tracking-wider text-rose-600 uppercase">
                EMERGENCY LOCK · GS1 AI (10)
              </span>
              <h2
                id={`${baseId}-title`}
                className="text-base font-extrabold text-slate-900"
              >
                {t("recall.title")}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-rose-100/60 hover:text-slate-900"
            aria-label={tApp("close")}
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/50 p-3.5 text-xs font-medium text-rose-900">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-600" />
            <span>{t("recall.description", { lotNumber })}</span>
          </div>

          <ProblemBanner problem={problem} />

          <div className="space-y-1.5">
            <label
              htmlFor={`${baseId}-confirm`}
              className="text-xs font-bold text-slate-700"
            >
              {t("recall.confirmLotLabel", { lotNumber })}{" "}
              <span className="text-rose-600">*</span>
            </label>
            <Input
              id={`${baseId}-confirm`}
              value={confirmNumber}
              onChange={(e) => setConfirmNumber(e.target.value)}
              placeholder={lotNumber}
              className="h-10 rounded-xl font-mono text-xs font-bold"
              autoComplete="off"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={`${baseId}-reason`}
              className="text-xs font-bold text-slate-700"
            >
              {t("recall.reasonLabel")} <span className="text-rose-600">*</span>
            </label>
            <textarea
              id={`${baseId}-reason`}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t("recall.reasonPlaceholder")}
              rows={3}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-900 shadow-2xs outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15"
              required
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={recallMutation.isPending}
              className="h-9 rounded-xl border-slate-200 px-4 text-xs font-bold text-slate-700"
            >
              {tApp("cancel")}
            </Button>
            <Button
              type="submit"
              disabled={!canSubmit}
              className="h-9 gap-1.5 rounded-xl bg-rose-700 px-4 text-xs font-extrabold text-white hover:bg-rose-800"
            >
              <AlertTriangle className="size-3.5" />
              <span>
                {recallMutation.isPending
                  ? tApp("loading")
                  : t("recall.submit")}
              </span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
