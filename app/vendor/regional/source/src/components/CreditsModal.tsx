import { checkCount } from './AtlasLinks';
import React from 'react';
import { X } from 'lucide-react';
import { getReviewStats, MANIFEST } from '../lib/anatomyGraph';

interface CreditsModalProps {
  open: boolean;
  onClose: () => void;
}

export const CreditsModal: React.FC<CreditsModalProps> = ({ open, onClose }) => {
  if (!open) return null;
  const stats = getReviewStats();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="credits-title"
    >
      <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto atlas-scroll rounded-xl border border-atlas-border bg-atlas-panel p-5 shadow-xl space-y-4 text-xs text-atlas-ink">
        <div className="flex items-center justify-between gap-2 border-b border-atlas-border pb-3">
          <h2 id="credits-title" className="text-lg font-serif font-semibold">
            Credits, Licence &amp; Data Audit
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close credits"
            className="p-1 rounded border border-atlas-border text-atlas-muted hover:text-atlas-ink"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 leading-relaxed">
          <p className="rounded-md border border-amber-300 bg-amber-50 p-2.5 text-amber-950 font-medium">
            Educational use only — this atlas is designed for educational purposes only and must not be used for
            clinical decision-making.
          </p>

          <div>
            <div className="font-semibold">3D Model Attribution &amp; Licence</div>
            <p className="text-atlas-muted mt-0.5">
              Built with <strong>Z-Anatomy</strong> (commit{' '}
              <code className="font-mono text-atlas-ink">{MANIFEST.source.commit.slice(0, 10)}</code>,{' '}
              {MANIFEST.source.licence}) and <strong>BodyParts3D</strong>, © The Database Center for Life Science
              (DBCLS).{' '}
              <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">
                Model license
              </a>{' '}
              ·{' '}
              <a href="source/README.md" target="_blank">
                Authors and changes
              </a>
              . The kidney and inner ear models are excluded. Attachment patches cover only the left upper limb.
              Colors and see-through highlights are illustrative.
            </p>
          </div>

          <div>
            <div className="font-semibold">Teaching material · GPL-3.0-or-later</div>
            <p className="text-atlas-muted mt-0.5">
              <strong>{stats.totalRecords}</strong> profiles containing <strong>{stats.totalFacts}</strong> cited
              entries. {stats.draftFacts} are drafts. Nerve maps and practice questions are also unreviewed. A
              second table supports {checkCount} named muscle–nerve pairs. They do not verify root levels, clinical
              guidance or 3D geometry.
            </p>
          </div>

          <div>
            <div className="font-semibold">Open Source</div>
            <p className="text-atlas-muted mt-0.5">
              This is a modified copy of{' '}
              <a
                href="https://github.com/musi27/live-anatomy-atlas/tree/a2b1f79ad94269ce78f7b10a36501644f874216e"
                target="_blank"
                rel="noopener"
              >
                Musi’s Live Anatomy Atlas
              </a>
              , adapted for Human Atlas on 19 December 2026. The viewer is distributed under the GPL, without
              warranty.{' '}
              <a href="source.zip" download>
                Download the source
              </a>{' '}
              ·{' '}
              <a href="source/LICENSE" target="_blank">
                GPL
              </a>{' '}
              ·{' '}
              <a href="notices.txt" target="_blank">
                Third-party notices
              </a>
              .
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
