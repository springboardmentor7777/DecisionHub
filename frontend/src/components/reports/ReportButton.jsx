import React, { useState } from 'react';
import reportsApi, { REPORT_REASONS, reasonLabel } from '../../api/reports';
import Alert from '../common/Alert';
import Button from '../common/Button';

/**
 * "Report" link that opens a small inline form. Use it for a comment (targetType="COMMENT") or a
 * public board (targetType="BOARD"). Only render it for content the user does not own.
 */
const ReportButton = ({ targetType, targetId, label = 'Report' }) => {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  if (done) {
    return <span className="text-xs font-semibold text-ink/55">Reported. A moderator will review it.</span>;
  }

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await reportsApi.create({ targetType, targetId, reason, details: details.trim() });
      setDone(true);
    } catch (reportError) {
      setError(reportError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <span className="inline-block">
      <button type="button" className="text-xs font-semibold text-ink/55 hover:text-red-700"
        aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        {open ? 'Cancel report' : label}
      </button>
      {open && (
        <form onSubmit={submit} className="mt-2 w-72 max-w-full space-y-2 rounded-lg border border-brand-900/15 bg-white p-3 text-left">
          {error && <Alert type="error">{error}</Alert>}
          <label htmlFor={`report-reason-${targetType}-${targetId}`} className="block text-xs font-semibold text-ink/70">Reason</label>
          <select id={`report-reason-${targetType}-${targetId}`} value={reason} onChange={(event) => setReason(event.target.value)}
            className="w-full rounded-lg border border-brand-900/20 bg-white px-2 py-1.5 text-sm">
            {REPORT_REASONS.map((item) => <option key={item} value={item}>{reasonLabel(item)}</option>)}
          </select>
          <label htmlFor={`report-details-${targetType}-${targetId}`} className="block text-xs font-semibold text-ink/70">Details (optional)</label>
          <textarea id={`report-details-${targetType}-${targetId}`} value={details} onChange={(event) => setDetails(event.target.value)}
            maxLength={1000} rows={2} className="w-full rounded-lg border border-brand-900/20 bg-white px-2 py-1.5 text-sm" />
          <Button type="submit" size="sm" variant="danger" loading={submitting}>Send report</Button>
        </form>
      )}
    </span>
  );
};

export default ReportButton;
