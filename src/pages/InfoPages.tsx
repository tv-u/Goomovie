import {useState} from 'react';

function LegalShell({
  title,
  updated,
  children,
}: {
  title: string;
  updated?: string;
  children: React.ReactNode;
}) {
  return (
    <article className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-2 border-b border-zinc-200 dark:border-zinc-800 pb-6">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
          {title}
        </h1>
        {updated && <p className="text-xs text-zinc-500">Last updated: {updated}</p>}
      </div>
      <div className="space-y-5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
        {children}
      </div>
    </article>
  );
}

export function AboutPage() {
  return (
    <LegalShell title="About GOOGOO MOVIES">
      <p>
        GOOGOO MOVIES is a fast, responsive entertainment discovery and playback hub designed around a clean separation of concerns:
      </p>
      <ul className="list-disc space-y-2 pl-5">
        <li>
          <strong>TMDB for Catalog Discovery:</strong> Titles, genres, release years, ratings, synopses, and episode metadata are structured directly around TMDB identifiers.
        </li>
        <li>
          <strong>frameXTV for Embedded Playback:</strong> Video playback uses the documented iframe URL structures (<code>/embed/&#123;id&#125;</code> for movies and <code>/embed/&#123;id&#125;/&#123;season&#125;/&#123;episode&#125;</code> for TV episodes) with origin- and source-verified postMessage controls.
        </li>
        <li>
          <strong>Local-First User Library:</strong> My List, Watch History, Continue Watching, and playback preferences live directly inside your browser so there is no mandatory account signup.
        </li>
      </ul>
      <p>
        Streaming availability on third-party providers is independent of catalog metadata. Only authorized media and distribution sources should be embedded or monetized.
      </p>
    </LegalShell>
  );
}

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('General Inquiry');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'sent' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');
    setFeedback('');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({name, email, topic, message}),
      });
      const data = (await res.json()) as {id?: string; error?: string};
      if (!res.ok) {
        throw new Error(data.error || 'Unable to submit message.');
      }
      setStatus('sent');
      setFeedback(`Message received (reference ${data.id}).`);
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setStatus('error');
      setFeedback((err as Error).message || 'Submission failed.');
    }
  };

  return (
    <LegalShell title="Contact">
      <p>
        Use the form below for general questions, catalog corrections, playback feedback, or copyright inquiries.
      </p>
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="contact-name" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Name
            </label>
            <input
              id="contact-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-900 dark:text-white"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="contact-email" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Email
            </label>
            <input
              id="contact-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-900 dark:text-white"
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="contact-topic" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Topic
          </label>
          <select
            id="contact-topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-900 dark:text-white"
          >
            <option>General Inquiry</option>
            <option>Catalog / Metadata Correction</option>
            <option>Playback Issue</option>
            <option>DMCA / Copyright Notice</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="contact-message" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Message
          </label>
          <textarea
            id="contact-message"
            required
            minLength={10}
            maxLength={2000}
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-900 dark:text-white"
          />
        </div>
        <button
          type="submit"
          disabled={status === 'submitting'}
          className="rounded-lg bg-[#E50914] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#c90812] disabled:opacity-60 cursor-pointer"
        >
          {status === 'submitting' ? 'Sending…' : 'Send Message'}
        </button>
        {feedback && (
          <p
            role="status"
            className={`text-xs ${
              status === 'error'
                ? 'text-red-500'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {feedback}
          </p>
        )}
      </form>
    </LegalShell>
  );
}

export function PrivacyPage() {
  return (
    <LegalShell title="Privacy Policy" updated="December 2026">
      <p>
        GOOGOO MOVIES prioritizes minimal data collection. Watch History, My List, Recently Viewed titles, and player preferences are stored locally in your browser via <code>localStorage</code> and never uploaded to third-party tracking servers by this application.
      </p>
      <p>
        When you open a Watch page, the embedded <strong>frameXTV</strong> player loads from <code>https://framextv.app</code> and is governed by that service’s own privacy policy and browser storage rules.
      </p>
      <p>
        When live catalog search is enabled on the server, search terms are proxied server-side to TMDB solely to return matching metadata; API credentials are never exposed in client-side code.
      </p>
    </LegalShell>
  );
}

export function TermsPage() {
  return (
    <LegalShell title="Terms of Use" updated="December 2026">
      <p>
        GOOGOO MOVIES provides an interface for discovering film, television, and anime metadata and launching embedded playback via documented player integrations.
      </p>
      <p>
        You agree to use this platform only for content that you are legally authorized to view or distribute in your jurisdiction. GOOGOO MOVIES does not bypass DRM, access restrictions, or copyright controls.
      </p>
      <p>
        Catalog presence does not represent a warranty of stream availability, subtitle completeness, or provider uptime.
      </p>
    </LegalShell>
  );
}

export function DmcaPage({onNavigate}: {onNavigate: (path: string) => void}) {
  return (
    <LegalShell title="DMCA & Copyright Notice" updated="December 2026">
      <p>
        GOOGOO MOVIES respects the intellectual property rights of creators, studios, and rights holders. This site does not host, transcode, or store video files on its servers.
      </p>
      <p>
        If you believe any catalog reference or embedded player link infringes your copyright, please submit a notice including the exact page URL, the TMDB identifier, proof of ownership or authorization, and your contact details via our{' '}
        <button
          type="button"
          onClick={() => onNavigate('/contact')}
          className="text-[#E50914] underline cursor-pointer"
        >
          Contact form
        </button>{' '}
        selecting the <strong>DMCA / Copyright Notice</strong> topic.
      </p>
    </LegalShell>
  );
}

export function NotFoundPage({onNavigate}: {onNavigate: (path: string) => void}) {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center space-y-4">
      <p className="font-mono text-xs text-[#E50914]">404</p>
      <h1 className="text-3xl font-bold text-zinc-900 dark:text-white">Page Not Found</h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        The route you requested does not exist in the GOOGOO MOVIES catalog.
      </p>
      <button
        type="button"
        onClick={() => onNavigate('/')}
        className="mt-2 rounded-lg bg-[#E50914] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#c90812] cursor-pointer"
      >
        Return Home
      </button>
    </div>
  );
}
