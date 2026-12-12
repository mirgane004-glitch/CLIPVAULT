import { useEffect } from 'react';
import { X } from 'lucide-react';

export function LegalModal({ type, onClose }) {
  useEffect(() => {
    if (!type) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [type, onClose]);

  if (!type) return null;

  const isTerms = type === 'terms';

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel glass-card max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {isTerms ? 'Terms of Use & Copyright Notice' : 'Privacy Policy'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="pressable rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isTerms ? (
          <div className="space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            <p>
              ClipVault does not host, store, or index copyrighted video content. All media is
              retrieved on-demand from publicly accessible URLs provided by the user.
            </p>
            <p>
              By using this tool, you confirm that you have the legal right or permission from the
              copyright holder to download the content for personal, offline, or fair-use purposes,
              and that you will comply with the terms of service of the source platforms.
            </p>
            <p>
              Automated scraping, bulk redistribution, or commercial re-uploading of third-party
              content without permission is prohibited.
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            <p>
              No user accounts or tracking cookies are required. Recent download history is stored
              only inside your own browser&apos;s local storage and can be cleared at any time.
            </p>
            <p>
              Temporary media files created during processing are deleted automatically after your
              download completes or after the server retention window expires.
            </p>
            <p>
              IP addresses may be processed transiently in memory solely for rate-limiting and abuse
              prevention.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
