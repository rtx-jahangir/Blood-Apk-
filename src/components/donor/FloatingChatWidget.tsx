import React, { Suspense, lazy } from 'react';
import { Donor, Language } from '../../types';
import { ArrowLeft, MessageSquare, X } from 'lucide-react';

const DonorChatView = lazy(() =>
  import('./DonorChatView').then((m) => ({ default: m.DonorChatView }))
);

interface FloatingChatWidgetProps {
  lang: Language;
  donors: Donor[];
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  unreadCount: number;
  activeDonor: Donor | null;
  onClearActiveDonor: () => void;
  onOpenAuthModal: () => void;
  onOpenRegister: () => void;
}

export const FloatingChatWidget: React.FC<FloatingChatWidgetProps> = ({
  lang,
  donors,
  isOpen,
  onOpen,
  onClose,
  unreadCount,
  activeDonor,
  onClearActiveDonor,
  onOpenAuthModal,
  onOpenRegister,
}) => {
  return (
    <>
      {/* Global Bottom-Right Floating Chat Launcher */}
      {!isOpen && (
        <button
          type="button"
          onClick={onOpen}
          aria-label={lang === 'bn' ? 'লাইভ চ্যাট খুলুন' : 'Open Live Chat'}
          data-testid="floating-chat-launcher"
          className="fixed bottom-20 right-3.5 lg:bottom-5 lg:right-5 z-40 min-h-[46px] px-3.5 py-2.5 rounded-2xl btn-crimson shadow-lg flex items-center gap-2 cursor-pointer whitespace-nowrap"
        >
          <div className="relative flex items-center justify-center">
            <MessageSquare className="w-4.5 h-4.5 shrink-0" />
            {unreadCount > 0 && (
              <span className="absolute -top-2 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-md bg-amber-400 text-slate-950 text-[10px] font-black tabular-nums flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </div>
          <span className="text-xs font-extrabold hidden sm:inline">
            {lang === 'bn' ? 'লাইভ চ্যাট' : 'Live Chat'}
          </span>
        </button>
      )}

      {/* Full-Screen Responsive Chat Overlay (fallback if opened directly as modal) */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-white dark:bg-[#0b111c]"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'bn' ? 'লাইভ মেসেঞ্জার' : 'Live Chat Messenger'}
          data-testid="floating-chat-drawer"
        >
          <div className="w-full h-full flex flex-col overflow-hidden">
            {/* Header with Back + Close */}
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b111c] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    if (activeDonor) {
                      onClearActiveDonor();
                    } else {
                      onClose();
                    }
                  }}
                  aria-label={lang === 'bn' ? 'ফিরে যান' : 'Back'}
                  className="min-h-[36px] px-2.5 py-1 rounded-xl btn-surface text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'bn' ? 'ফিরে যান' : 'Back'}</span>
                </button>
                <div className="min-w-0">
                  <h2 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                    {activeDonor
                      ? `${lang === 'bn' ? 'চ্যাট' : 'Chat'} · ${activeDonor.name}`
                      : lang === 'bn'
                      ? 'লাইভ মেসেঞ্জার ও চ্যাট'
                      : 'Live Chat & Community'}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={lang === 'bn' ? 'চ্যাট বন্ধ করুন' : 'Close Chat'}
                className="min-h-[36px] min-w-[36px] rounded-xl btn-surface flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Full-Screen Chat Body */}
            <div className="flex-1 min-h-0 overflow-hidden @container">
              <Suspense
                fallback={
                  <div className="h-full flex items-center justify-center text-xs font-bold text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? 'চ্যাট লোড হচ্ছে...' : 'Loading chat...'}
                  </div>
                }
              >
                <DonorChatView
                  lang={lang}
                  donors={donors}
                  initialDonor={activeDonor}
                  onClearInitialDonor={onClearActiveDonor}
                  onOpenAuthModal={onOpenAuthModal}
                  onOpenRegister={onOpenRegister}
                />
              </Suspense>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
