import { useState } from "react";
import { Flag, X } from "lucide-react";
import { reportApi } from "../api/domain";

const REPORT_REASONS = [
  "Spam or misleading content",
  "Harassment or abusive language",
  "Off-topic or low-effort post",
  "Rule violation in community",
  "Other",
];

export default function ReportModal({
  isOpen,
  onClose,
  targetType,
  targetId,
  targetLabel = "item",
  onSubmitted,
}) {
  const [selectedReason, setSelectedReason] = useState(REPORT_REASONS[0]);
  const [customNote, setCustomNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  if (!isOpen) return null;

  const finalReason =
    selectedReason === "Other"
      ? customNote.trim()
      : customNote.trim()
        ? `${selectedReason} — ${customNote.trim()}`
        : selectedReason;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!finalReason) {
      setError("Please select or enter a reason for reporting.");
      return;
    }

    setSubmitting(true);
    try {
      await reportApi.create(targetType, targetId, finalReason);
      setSuccessMsg("Report submitted. Moderators and admins will review it.");
      setCustomNote("");
      if (onSubmitted) onSubmitted();
      setTimeout(() => {
        setSuccessMsg("");
        onClose();
      }, 900);
    } catch (err) {
      if (err.response?.status === 409 && onSubmitted) {
        onSubmitted();
      }
      setError(err.response?.data?.message || "Failed to submit report.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-plum/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-plum/10 bg-white p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-burgundy/10 text-burgundy">
              <Flag className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-plum">Report {targetLabel}</h2>
              <p className="text-[11px] text-plum/50">
                Help keep the community safe and on-topic.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-plum/40 hover:bg-plum/5 hover:text-plum"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-plum">
              Reason
            </label>
            <select
              value={selectedReason}
              onChange={(e) => setSelectedReason(e.target.value)}
              className="w-full rounded-xl border border-plum/15 bg-ivory/60 px-3 py-2 text-xs text-plum focus:border-sunset focus:outline-none"
            >
              {REPORT_REASONS.map((reason) => (
                <option key={reason} value={reason}>
                  {reason}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-plum">
              Additional details {selectedReason !== "Other" && "(optional)"}
            </label>
            <textarea
              rows={3}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder={
                selectedReason === "Other"
                  ? "Describe why this should be reviewed..."
                  : "Add context if helpful..."
              }
              className="w-full rounded-xl border border-plum/15 bg-ivory/60 px-3 py-2 text-xs text-plum focus:border-sunset focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-burgundy/10 px-3 py-2 text-xs text-burgundy">
              {error}
            </p>
          )}

          {successMsg && (
            <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
              {successMsg}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-plum/15 px-3.5 py-2 text-xs font-semibold text-plum/70 hover:bg-plum/5 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-sunset px-4 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95 disabled:opacity-50"
            >
              {submitting ? "Submitting..." : "Submit Report"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}