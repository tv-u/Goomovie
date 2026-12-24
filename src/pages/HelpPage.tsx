import {
  Check,
  Clock,
  Copy,
  Download,
  Film,
  HelpCircle,
  Mail,
  PlayCircle,
  ShieldCheck,
} from 'lucide-react';
import {useState} from 'react';
import {BannerAd} from '../components/BannerAd';

interface HelpPageProps {
  onNavigate: (path: string) => void;
}

const SUPPORT_EMAIL = 'help.wowmovies@gmail.com';

export function HelpPage({onNavigate}: HelpPageProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      const temp = document.createElement('textarea');
      temp.value = SUPPORT_EMAIL;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* Hero Help Card */}
      <section className="relative overflow-hidden rounded-3xl border border-emerald-500/35 bg-white dark:bg-[#0D1422] p-6 sm:p-10 shadow-2xl">
        <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-emerald-500/15 blur-3xl" />

        <div className="relative space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-t border-emerald-200/70 border-b-[3px] border-b-emerald-900 bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-700 text-white shadow-[0_4px_0_#064e3b,0_10px_24px_-6px_rgba(16,185,129,0.7)]">
              <HelpCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
                Help &amp; Support Center
              </h1>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Response Time: 24 – 48 Hours
              </p>
            </div>
          </div>

          {/* English Support Note */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#141F32]/80 p-5 space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              English
            </p>
            <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
              If you experience any issue on our website — such as playback errors, missing movies
              or episodes, broken links, app installation problems, or copyright inquiries — please
              feel free to email us at{' '}
              <a
                href={`mailto:${SUPPORT_EMAIL}?subject=GOOMOVIES%20Support%20Request`}
                className="font-bold text-emerald-600 dark:text-emerald-400 underline underline-offset-2"
              >
                {SUPPORT_EMAIL}
              </a>
              . Our support team reviews every message carefully and will respond within{' '}
              <strong>24 to 48 hours</strong>.
            </p>
          </div>

          {/* Hindi Support Note */}
          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-50/70 dark:bg-emerald-950/25 p-5 space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              हिन्दी (Hindi)
            </p>
            <p className="text-sm sm:text-base leading-relaxed text-slate-800 dark:text-slate-100">
              अगर आपको वेबसाइट पर किसी भी तरह की समस्या आ रही है — जैसे वीडियो प्ले न होना, कोई मूवी
              या एपिसोड न मिलना, ब्रोकन लिंक, ऐप इंस्टॉल करने में दिक्कत, या कोई सुझाव/कॉपीराइट
              सहायता — तो कृपया हमें{' '}
              <a
                href={`mailto:${SUPPORT_EMAIL}?subject=GOOMOVIES%20Support%20Request`}
                className="font-bold text-emerald-700 dark:text-emerald-300 underline underline-offset-2"
              >
                {SUPPORT_EMAIL}
              </a>{' '}
              पर ईमेल करें। हमारी सपोर्ट टीम आपके ईमेल की जांच करके{' '}
              <strong>24 से 48 घंटे</strong> के अंदर आपको जवाब देगी।
            </p>
          </div>

          {/* Primary 3D Green Support Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href={`mailto:${SUPPORT_EMAIL}?subject=GOOMOVIES%20Support%20Request`}
              className="relative inline-flex h-12 items-center justify-center gap-2 rounded-xl border-t border-emerald-200/70 border-b-[4px] border-b-[#064e3b] bg-gradient-to-b from-[#34d399] via-[#10b981] to-[#047857] px-6 text-sm font-extrabold tracking-wide text-white shadow-[0_4px_0_#053e2f,0_12px_26px_-6px_rgba(16,185,129,0.75),inset_0_1px_0_rgba(255,255,255,0.45)] transition-all hover:from-[#4ade80] hover:via-[#16c98e] hover:to-[#058a65] active:translate-y-[2px] active:border-b-2"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              Email Support Now
            </a>

            <button
              type="button"
              onClick={() => void handleCopyEmail()}
              className="btn-secondary h-12 px-5 text-sm font-semibold cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  Email Copied!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-[#00E5FF]" aria-hidden="true" />
                  {SUPPORT_EMAIL}
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      <BannerAd slotId="help-page" />

      {/* Quick Troubleshooting Guide */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {[
          {
            icon: PlayCircle,
            title: 'Video Not Playing? / वीडियो नहीं चल रहा?',
            body: 'Switch to another server (Vega, Nebula, Sirius, Solis) in the player bar. Our 5-second auto-failover also switches servers automatically. (प्लेयर बार में दूसरा सर्वर चुनें।)',
          },
          {
            icon: Download,
            title: 'How to Install the App / ऐप कैसे इंस्टॉल करें?',
            body: 'Tap the 3D Red "Install App" button at the top right to install GOOMOVIES directly on your home screen. (ऊपर दाईं ओर लाल "Install App" बटन दबाएं।)',
          },
          {
            icon: Film,
            title: 'Missing Movie or Episode? / मूवी नहीं मिली?',
            body: 'Use Smart Search to find live TMDB titles, or email the exact title name & release year to our support email. (Smart Search से खोजें या नाम और साल हमें ईमेल करें।)',
          },
          {
            icon: ShieldCheck,
            title: 'DMCA & Copyright / कॉपीराइट सहायता',
            body: 'For urgent copyright notices or takedown requests, email us or review our DMCA policy page anytime. (कॉपीराइट या DMCA सूचना के लिए सीधे ईमेल करें।)',
            actionLabel: 'Open DMCA Page',
            actionPath: '/dmca',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1422] p-5 space-y-2.5 shadow-md"
            >
              <div className="flex items-center gap-2.5">
                <Icon className="h-5 w-5 text-emerald-500 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {card.title}
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-[#AAB6C8]">
                {card.body}
              </p>
              {card.actionPath && (
                <button
                  type="button"
                  onClick={() => onNavigate(card.actionPath!)}
                  className="text-xs font-semibold text-[#00E5FF] hover:underline cursor-pointer"
                >
                  {card.actionLabel} →
                </button>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
