import React, { useState } from 'react';
import { Flag } from 'lucide-react';
import reportsApi, { REPORT_REASONS, reasonLabel } from '../../api/reports';
import Alert from '../common/Alert';
import Button from '../common/Button';
import Modal from '../common/Modal';

const REASON_HELP = {
  SPAM: 'Advertising, repeated posts or irrelevant links.',
  HARASSMENT: 'Targeting, insulting or threatening someone.',
  INAPPROPRIATE: 'Offensive, explicit or otherwise unsuitable content.',
  MISINFORMATION: 'Claims that are false or deliberately misleading.',
  OTHER: 'Something else a moderator should look at.',
};

/**
 * "Report" link that opens a report dialog. Use it for a comment (targetType="COMMENT") or a
 * public board (targetType="BOARD"). Only render it for content the user does not own.
 */
const ReportButton = ({ targetType, targetId, label = 'Report' }) => {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const noun = targetType === 'BOARD' ? 'board' : 'comment';
  const idBase = `report-${targetType}-${targetId}`;

  if (done) {
    return <span className="text-xs font-semibold text-ink/55" role="status">Reported. A moderator will review it.</span>;
  }

  const close = () => {
    if (submitting) return;
    setOpen(false);
    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await reportsApi.create({ targetType, targetId, reason, details: details.trim() });
      setOpen(false);
      setDone(true);
    } catch (reportError) {
      setError(reportError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button type="button" className="inline-flex items-center gap-1 text-xs font-semibold text-ink/55 hover:text-red-700"
        aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Flag size={12} /> {label}
      </button>
      <Modal open={open} onClose={close} title={`Report this ${noun}`}
        description="Reports go to the moderators. The author is not told who reported it.">
        <form id={`${idBase}-form`} onSubmit={submit} className="space-y-4">
          {error && <Alert type="error">{error}</Alert>}
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-ink/85">Why are you reporting it?</legend>
            <div className="space-y-2">
              {REPORT_REASONS.map((item) => (
                <label key={item} htmlFor={`${idBase}-${item}`}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 ${reason === item ? 'border-brand-600 bg-brand-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                  <input id={`${idBase}-${item}`} type="radio" name={`${idBase}-reason`} value={item} checked={reason === item}
                    onChange={() => setReason(item)} className="mt-1 accent-brand-700" />
                  <span>
                    <span className="block text-sm font-semibold">{reasonLabel(item)}</span>
                    <span className="block text-xs text-ink/55">{REASON_HELP[item]}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor={`${idBase}-details`} className="mb-1.5 block text-sm font-semibold text-ink/85">
              Details <span className="font-normal text-ink/50">(optional)</span>
            </label>
            <textarea id={`${idBase}-details`} value={details} onChange={(event) => setDetails(event.target.value)}
              maxLength={1000} rows={3} className="w-full rounded-lg border border-brand-900/20 bg-white px-3 py-2 text-sm"
              placeholder="Anything that helps the moderator understand the problem" />
            <p className="mt-1 text-right text-xs text-ink/45">{details.length}/1000</p>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={close} disabled={submitting}>Cancel</Button>
            <Button type="submit" variant="danger" loading={submitting}>Send report</Button>
          </div>
        </form>
      </Modal>
    </>
  );
};

export default ReportButton;
