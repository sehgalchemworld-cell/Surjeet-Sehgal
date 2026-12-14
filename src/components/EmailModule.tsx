import React, { useState } from 'react';
import { Copy, ExternalLink, Loader2, Mail, ShieldCheck, Trash2 } from 'lucide-react';
import { EmailDraftRecord } from '../types';

interface EmailModuleProps {
  drafts: EmailDraftRecord[];
  onSaveDraft: (draft: EmailDraftRecord) => void;
  onUpdateDraft: (id: string, patch: Partial<EmailDraftRecord>) => void;
  onDeleteDraft: (id: string) => void;
  onLogActivity: (
    module: string,
    action: string,
    outcome: 'Completed' | 'Pending Approval' | 'Failed' | 'Info'
  ) => void;
}

export const EmailModule: React.FC<EmailModuleProps> = ({
  drafts,
  onSaveDraft,
  onUpdateDraft,
  onDeleteDraft,
  onLogActivity,
}) => {
  const [recipient, setRecipient] = useState('');
  const [purpose, setPurpose] = useState('');
  const [tone, setTone] = useState('Executive & Clear');
  const [language, setLanguage] = useState('English');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleDraftEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!purpose.trim() || loading) return;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/jarvis/email-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient: recipient.trim(),
          purpose: purpose.trim(),
          tone,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not draft email.');

      const record: EmailDraftRecord = {
        id: `mail-${Date.now()}`,
        recipient: recipient.trim(),
        subject: data.subject || 'Draft Subject',
        body: data.body || '',
        reviewNotes: Array.isArray(data.reviewNotes) ? data.reviewNotes : [],
        confirmed: false,
        createdAt: new Date().toISOString(),
      };
      onSaveDraft(record);
      onLogActivity(
        'Email Assistant',
        `Drafted email "${record.subject}" (awaiting user review)`,
        'Pending Approval'
      );
      setPurpose('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate email draft.';
      setError(msg);
      onLogActivity('Email Assistant', msg, 'Failed');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyDraft = async (draft: EmailDraftRecord) => {
    const text = `To: ${draft.recipient}\nSubject: ${draft.subject}\n\n${draft.body}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(draft.id);
      onLogActivity('Email Assistant', `Copied approved draft "${draft.subject}"`, 'Completed');
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  const buildMailtoHref = (draft: EmailDraftRecord) => {
    const cleanTo = draft.recipient.replace(/[\r\n]/g, '').trim();
    const params = new URLSearchParams({
      subject: draft.subject,
      body: draft.body,
    });
    return `mailto:${encodeURIComponent(cleanTo)}?${params.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-slate-100">Email Assistant</h2>
        <p className="mt-1 text-sm text-slate-400">
          Draft professional client proposals, student updates, and follow-ups with mandatory confirmation before sending.
        </p>
      </div>

      {/* Explicit Safety Policy Banner */}
      <div className="flex items-start gap-3 rounded-xl border border-cyan-500/25 bg-[#08152C] px-4 py-3.5 text-xs leading-relaxed text-slate-300">
        <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-cyan-400" />
        <p>
          <strong className="font-semibold text-slate-100">Confirmation Gate Active:</strong> NEXT JARVIS never sends emails automatically or accesses private inboxes without authorization. Review and edit every draft, tick the confirmation checkbox, and launch your default mail app or copy the approved message.
        </p>
      </div>

      {/* Compose Form */}
      <form
        onSubmit={handleDraftEmail}
        className="rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="email"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder="Recipient email (optional)"
            className="rounded-lg border border-slate-700/80 bg-[#040915] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
          />
          <select
            value={tone}
            onChange={(e) => setTone(e.target.value)}
            className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2.5 text-sm text-slate-100 focus:border-cyan-400/70 focus:outline-none"
            aria-label="Email tone"
          >
            <option value="Executive & Clear">Executive &amp; Clear</option>
            <option value="Warm & Friendly">Warm &amp; Friendly</option>
            <option value="Client Follow-Up">Client Follow-Up</option>
            <option value="Parent / Academic Notice">Parent / Academic Notice</option>
          </select>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="rounded-lg border border-slate-700/80 bg-[#040915] px-3 py-2.5 text-sm text-slate-100 focus:border-cyan-400/70 focus:outline-none"
            aria-label="Email language"
          >
            <option value="English">English</option>
            <option value="Hindi">Hindi</option>
            <option value="Hinglish">Hinglish</option>
          </select>
        </div>

        <textarea
          required
          rows={3}
          value={purpose}
          onChange={(e) => setPurpose(e.target.value)}
          placeholder="Describe what the email should say (e.g., Follow up on our Next FutureX Instagram ad proposal and offer a 15-minute review call tomorrow at 5 PM)"
          className="w-full rounded-lg border border-slate-700/80 bg-[#040915] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:outline-none"
        />

        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={loading || !purpose.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-cyan-500 disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
            <span>{loading ? 'Drafting...' : 'Draft Email'}</span>
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/35 bg-rose-950/30 p-3 text-sm text-rose-200">
            {error}
          </div>
        )}
      </form>

      {/* Saved Drafts with Mandatory Confirmation Gate */}
      <div className="space-y-4">
        {drafts.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#071022]/85 p-10 text-center">
            <p className="text-sm font-medium text-slate-300">No email drafts yet.</p>
            <p className="mt-1 text-xs text-slate-500">
              Compose an email above or ask JARVIS by voice to draft one for review.
            </p>
          </div>
        ) : (
          drafts.map((draft) => (
            <div
              key={draft.id}
              className="rounded-xl border border-slate-800 bg-[#071022]/90 p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="email"
                      value={draft.recipient}
                      onChange={(e) =>
                        onUpdateDraft(draft.id, { recipient: e.target.value, confirmed: false })
                      }
                      placeholder="Recipient email"
                      className="rounded-lg border border-slate-800 bg-[#040915] px-3 py-2 text-xs text-slate-100 focus:border-cyan-400/70 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={draft.subject}
                      onChange={(e) =>
                        onUpdateDraft(draft.id, { subject: e.target.value, confirmed: false })
                      }
                      placeholder="Subject line"
                      className="rounded-lg border border-slate-800 bg-[#040915] px-3 py-2 text-xs font-medium text-slate-100 focus:border-cyan-400/70 focus:outline-none"
                    />
                  </div>
                  <textarea
                    rows={6}
                    value={draft.body}
                    onChange={(e) =>
                      onUpdateDraft(draft.id, { body: e.target.value, confirmed: false })
                    }
                    className="w-full rounded-lg border border-slate-800 bg-[#040915] p-3 text-sm leading-relaxed text-slate-100 focus:border-cyan-400/70 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteDraft(draft.id)}
                  className="rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-slate-400 hover:border-rose-500/40 hover:text-rose-300 transition-colors"
                  aria-label="Delete draft"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {draft.reviewNotes.length > 0 && (
                <div className="text-xs text-slate-400">
                  <span className="font-medium text-slate-300">Review checklist: </span>
                  {draft.reviewNotes.join(' · ')}
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-800/80 pt-4">
                <label className="inline-flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={draft.confirmed}
                    onChange={(e) => onUpdateDraft(draft.id, { confirmed: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-600 accent-cyan-500"
                  />
                  <span>I have reviewed the recipient, subject, and message content.</span>
                </label>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!draft.confirmed}
                    onClick={() => handleCopyDraft(draft)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{copiedId === draft.id ? 'Copied' : 'Copy Approved Email'}</span>
                  </button>

                  {draft.confirmed ? (
                    <a
                      href={buildMailtoHref(draft)}
                      onClick={() =>
                        onLogActivity(
                          'Email Assistant',
                          `Opened approved email "${draft.subject}" in mail app`,
                          'Completed'
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-cyan-500 transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Open in Mail App</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-500 cursor-not-allowed whitespace-nowrap"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Confirm to Open Mail App</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
