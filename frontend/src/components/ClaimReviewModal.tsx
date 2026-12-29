import { useState } from 'react';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Trash2,
  ShieldCheck,
  MapPin,
  Sparkles,
} from 'lucide-react';
import type { ExtractedClaim } from '../types';

interface ClaimReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  claims: ExtractedClaim[];
  onConfirmVerify: (editedClaims: ExtractedClaim[]) => void;
  isVerifying?: boolean;
}

export function ClaimReviewModal({
  isOpen,
  onClose,
  claims: initialClaims,
  onConfirmVerify,
  isVerifying = false,
}: ClaimReviewModalProps) {
  const [claimsList, setClaimsList] = useState<ExtractedClaim[]>(initialClaims);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    new Set(initialClaims.filter((c) => c.verifiable).map((c) => c.claim_id))
  );

  if (!isOpen) return null;

  const handleToggleSelect = (claimId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(claimId)) {
        next.delete(claimId);
      } else {
        next.add(claimId);
      }
      return next;
    });
  };

  const handleUpdateText = (claimId: string, newText: string) => {
    setClaimsList((prev) =>
      prev.map((c) => (c.claim_id === claimId ? { ...c, claim_text: newText } : c))
    );
  };

  const handleDeleteClaim = (claimId: string) => {
    setClaimsList((prev) => prev.filter((c) => c.claim_id !== claimId));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(claimId);
      return next;
    });
  };

  const handleAddClaim = () => {
    const newId = `claim-custom-${Date.now()}`;
    const newClaim: ExtractedClaim = {
      claim_id: newId,
      claim_text: '',
      original_sentence: '',
      source_location: 'User Defined Claim',
      is_vague_or_subjective: false,
      verifiable: true,
      claim_type: 'factual',
    };
    setClaimsList((prev) => [...prev, newClaim]);
    setSelectedIds((prev) => new Set(prev).add(newId));
  };

  const handleConfirm = () => {
    const filtered = claimsList.filter(
      (c) => selectedIds.has(c.claim_id) && c.claim_text.trim().length > 0
    );
    if (filtered.length === 0) {
      alert('Please select at least one claim to verify.');
      return;
    }
    onConfirmVerify(filtered);
  };

  const selectedCount = selectedIds.size;
  const totalCount = claimsList.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-slate-800 bg-slate-900/90">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Review & Refine Extracted Claims</h2>
              <p className="text-xs text-slate-400">
                Segmented factual statements ready for independent multi-source verification
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isVerifying}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action bar & Stats */}
        <div className="px-6 py-3 flex flex-wrap items-center justify-between gap-3 bg-slate-950/40 border-b border-slate-800/80 text-xs">
          <div className="flex items-center gap-3">
            <span className="font-medium text-slate-300">
              {selectedCount} of {totalCount} claims selected for investigation
            </span>
          </div>
          <button
            onClick={handleAddClaim}
            type="button"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-400 hover:text-cyan-300 border border-slate-700 text-xs font-medium transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Custom Claim</span>
          </button>
        </div>

        {/* Claims List Scrollable Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3.5">
          {claimsList.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-sm">
              No claims remaining. Click &ldquo;Add Custom Claim&rdquo; above to input one.
            </div>
          ) : (
            claimsList.map((c, idx) => {
              const isSelected = selectedIds.has(c.claim_id);
              return (
                <div
                  key={c.claim_id}
                  className={`p-4 rounded-xl border transition-all duration-150 ${
                    isSelected
                      ? 'bg-slate-900/90 border-slate-700 shadow-md'
                      : 'bg-slate-950/40 border-slate-800/60 opacity-65'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelect(c.claim_id)}
                          className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-cyan-500 focus:ring-cyan-500/30 cursor-pointer"
                        />
                        <span className="text-xs font-bold text-slate-300">Claim #{idx + 1}</span>
                      </label>

                      {c.source_location && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
                          <MapPin className="w-3 h-3 text-cyan-400" />
                          {c.source_location}
                        </span>
                      )}

                      {c.verifiable ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-950/50 text-emerald-300 border border-emerald-800/40">
                          <CheckCircle2 className="w-3 h-3" />
                          Verifiable
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded bg-amber-950/50 text-amber-300 border border-amber-800/40">
                          <AlertTriangle className="w-3 h-3" />
                          {c.claim_type || 'Unverifiable'}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteClaim(c.claim_id)}
                      className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                      title="Remove claim"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Editable claim textarea */}
                  <textarea
                    rows={2}
                    value={c.claim_text}
                    onChange={(e) => handleUpdateText(c.claim_id, e.target.value)}
                    placeholder="Enter claim text..."
                    className="w-full text-xs sm:text-sm p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/20 resize-none font-medium leading-relaxed"
                  />

                  {c.unverifiable_reason && !c.verifiable && (
                    <p className="mt-1.5 text-[11px] text-amber-300/80 flex items-center gap-1">
                      <span>⚠️ Note: {c.unverifiable_reason}</span>
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 flex items-center justify-between border-t border-slate-800 bg-slate-900/90">
          <button
            type="button"
            onClick={onClose}
            disabled={isVerifying}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-slate-200 bg-slate-800 hover:bg-slate-700/80 transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={isVerifying || selectedCount === 0}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-slate-950 bg-gradient-to-r from-cyan-400 to-teal-400 hover:from-cyan-300 hover:to-teal-300 shadow-lg shadow-cyan-950/40 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{isVerifying ? 'Verifying Claims...' : `Verify ${selectedCount} Selected Claim${selectedCount === 1 ? '' : 's'}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
