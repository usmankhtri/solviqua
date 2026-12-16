import React from 'react';
import type { CategorySummary, StudioManifest } from '../lib/platformTypes';

interface DocsPortalProps {
  studios: StudioManifest[];
  categories: CategorySummary[];
  liveCount: number;
  subToolCount: number;
  onNavigate: (path: string) => void;
}

const SECTIONS: Array<[string, string]> = [
  ['#quick-start', '1. Quick Start Guide'],
  ['#smart-search', '2. Search & Smart Suggestions'],
  ['#privacy-safety', '3. Privacy & File Safety'],
  ['#guide-shortcuts', '4. Corner Guide & Shortcuts'],
  ['#install-offline', '5. Offline Use & Install'],
  ['#directory-faq', '6. Studio Directory & FAQ'],
];

export const DocsPortal: React.FC<DocsPortalProps> = ({
  studios,
  categories,
  liveCount,
  subToolCount,
  onNavigate,
}) => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-12">
      {/* Stripe-Style Sticky Left Sidebar */}
      <aside className="lg:col-span-3 lg:sticky lg:top-24 self-start space-y-6">
        <div className="space-y-1">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#93C5FD] px-3 pb-1.5">
            Help &amp; Guides
          </div>
          <nav aria-label="Help sections" className="space-y-1 text-sm">
            {SECTIONS.map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="block px-3 py-2 rounded-lg text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F1F5F9] dark:hover:bg-[#0F1D32] transition-colors"
              >
                {label}
              </a>
            ))}
          </nav>
        </div>

        {liveCount > 0 && (
          <div className="p-4 rounded-xl sq-surface text-xs space-y-1.5 text-[#334155] dark:text-[#CBD5E1]">
            <div className="font-display font-semibold text-[#0F172A] dark:text-[#F8FAFC]">Available Right Now</div>
            <div className="font-mono tabular-nums">
              {liveCount === 1 ? '1 live studio' : `${liveCount} live studios`}
            </div>
            <div className="font-mono tabular-nums">{subToolCount} built-in tools</div>
            <div className="font-mono tabular-nums">
              {categories.length === 1 ? '1 active domain' : `${categories.length} active domains`}
            </div>
          </div>
        )}
      </aside>

      {/* Readable Editorial End-User Documentation */}
      <article className="lg:col-span-9 space-y-16 max-w-3xl">
        <header className="space-y-4 border-b border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)] pb-8">
          <p className="font-mono text-xs uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA]">User Guide</p>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#0F172A] dark:text-[#F8FAFC]">
            Help &amp; Guides
          </h1>
          <p className="text-base sm:text-lg text-[#334155] dark:text-[#CBD5E1]">
            Everything you need to get clean results fast—how studios work, how to search naturally, how your files stay private, and how to use Solviqua offline.
          </p>
        </header>

        {/* 1. Quick Start Guide */}
        <section id="quick-start" className="space-y-5 scroll-mt-24">
          <h2 className="font-display font-bold text-2xl text-[#0F172A] dark:text-[#F8FAFC]">1. Quick Start Guide</h2>
          <p className="text-[#334155] dark:text-[#CBD5E1]">
            Solviqua groups related tools into calm, all-in-one studios so you never have to bounce between ten separate websites or re-upload the same file twice.
          </p>
          <ol className="list-decimal ps-5 space-y-3 text-[#334155] dark:text-[#CBD5E1]">
            <li>
              <strong className="text-[#0F172A] dark:text-[#F8FAFC]">Open one studio for your task.</strong> Drop your file once into the workspace or click <strong>Load Sample</strong> to try things safely first.
            </li>
            <li>
              <strong className="text-[#0F172A] dark:text-[#F8FAFC]">Move freely between tabs.</strong> Every tab along the side rail keeps your active file loaded in memory—merge, compress, clean, or convert without starting over.
            </li>
            <li>
              <strong className="text-[#0F172A] dark:text-[#F8FAFC]">Start simple, adjust when needed.</strong> Pick one of the three plain-language presets for immediate results, or expand the detailed options panel whenever you want exact control.
            </li>
            <li>
              <strong className="text-[#0F172A] dark:text-[#F8FAFC]">Download cleanly.</strong> Preview your result right in the output stage and copy or download with zero watermarks, zero signups, and zero paywalls.
            </li>
          </ol>
          <div className="p-4 rounded-xl sq-callout text-sm text-[#0F172A] dark:text-[#F8FAFC]">
            <strong>Tip:</strong> Want to keep your favorite studios one click away? Click <strong>Pin Studio</strong> at the top of any studio and access it anytime from <strong>Settings</strong>.
          </div>
        </section>

        {/* 2. Search & Smart Suggestions */}
        <section id="smart-search" className="space-y-5 scroll-mt-24 pt-8 border-t border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)]">
          <h2 className="font-display font-bold text-2xl text-[#0F172A] dark:text-[#F8FAFC]">2. Search &amp; Smart Suggestions</h2>
          <p className="text-[#334155] dark:text-[#CBD5E1]">
            The centered search bar is your fastest way across Solviqua. Press{' '}
            <kbd className="font-mono text-xs px-1.5 py-0.5 rounded border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)]">⌘K</kbd> on Mac or{' '}
            <kbd className="font-mono text-xs px-1.5 py-0.5 rounded border border-[#E2E8F0] dark:border-[rgba(148,163,184,0.22)]">Ctrl+K</kbd> on Windows and Linux from any page.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-5 rounded-xl sq-surface space-y-2">
              <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]">Jump directly to any action</h3>
              <p className="text-sm text-[#334155] dark:text-[#CBD5E1]">
                Search specific actions like <em>"unlock PDF"</em>, <em>"trim audio"</em>, or <em>"remove background"</em> to land straight on the exact tab you need—even if you make a small typo.
              </p>
            </div>
            <div className="p-5 rounded-xl sq-surface space-y-2">
              <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]">Describe a multi-step goal</h3>
              <p className="text-sm text-[#334155] dark:text-[#CBD5E1]">
                Type three or more words (or start with <code className="text-xs">?</code>), such as <em>"compress a 400mb PDF for email"</em>, and Smart Suggestions will map out the right steps right at the top of the list.
              </p>
            </div>
            <div className="p-5 rounded-xl sq-surface space-y-2 sm:col-span-2">
              <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]">Paste links or text snippets directly</h3>
              <p className="text-sm text-[#334155] dark:text-[#CBD5E1]">
                Paste a web URL, JSON block, hex color (like <code className="text-xs">#2563EB</code>), academic DOI, or token straight into Search. Solviqua recognizes the format automatically and suggests the best studio pre-filled for you.
              </p>
            </div>
          </div>
        </section>

        {/* 3. Privacy & How Your Files Are Handled */}
        <section id="privacy-safety" className="space-y-5 scroll-mt-24 pt-8 border-t border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)]">
          <h2 className="font-display font-bold text-2xl text-[#0F172A] dark:text-[#F8FAFC]">3. Privacy &amp; How Your Files Are Handled</h2>
          <p className="text-[#334155] dark:text-[#CBD5E1]">
            Every studio clearly tells you how your file is processed before you run anything—no hidden uploads, no account required, and no advertising trackers.
          </p>
          <div className="space-y-4">
            <div className="p-5 rounded-xl sq-surface space-y-1.5">
              <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]">Private · On your device</h3>
              <p className="text-sm text-[#334155] dark:text-[#CBD5E1]">
                When you see <strong>Private · On your device</strong>, all work happens directly inside your own browser memory. Your files never leave your computer or phone, never touch a server, and stay completely under your control.
              </p>
            </div>
            <div className="p-5 rounded-xl sq-surface space-y-1.5">
              <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]">Cloud assisted (for heavy tasks)</h3>
              <p className="text-sm text-[#334155] dark:text-[#CBD5E1]">
                A few specialized tasks—such as optical text recognition or heavy media conversion—use temporary cloud assistance. Your file is encrypted in transit, processed inside a private temporary session, and deleted automatically as soon as your download completes.
              </p>
            </div>
          </div>
        </section>

        {/* 4. Using the Corner Guide & Shortcuts */}
        <section id="guide-shortcuts" className="space-y-5 scroll-mt-24 pt-8 border-t border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)]">
          <h2 className="font-display font-bold text-2xl text-[#0F172A] dark:text-[#F8FAFC]">4. Using the Corner Guide &amp; Shortcuts</h2>
          <p className="text-[#334155] dark:text-[#CBD5E1]">
            Every studio includes a quiet <strong>? Guide</strong> button in the bottom corner. Open it anytime for a concise 3-page walkthrough: <strong>Overview</strong>, <strong>Steps &amp; Presets</strong> (with a one-click <strong>Load Sample</strong> button so you can experiment without using your own files), and <strong>How It Works &amp; Privacy</strong>.
          </p>
          <div className="rounded-xl sq-surface overflow-hidden">
            <table className="w-full text-start text-sm">
              <thead className="border-b border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)] bg-[#F8FAFC] dark:bg-[#0F1D32] text-xs text-[#64748B] dark:text-[#93C5FD]">
                <tr>
                  <th className="py-3 px-4 text-start font-medium">Shortcut</th>
                  <th className="py-3 px-4 text-start font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[rgba(148,163,184,0.14)] text-[#334155] dark:text-[#CBD5E1]">
                <tr>
                  <td className="py-3 px-4 font-mono text-xs text-[#0F172A] dark:text-[#F8FAFC]">⌘K / Ctrl+K</td>
                  <td className="py-3 px-4">Open Search &amp; Smart Suggestions from anywhere</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-mono text-xs text-[#0F172A] dark:text-[#F8FAFC]">?</td>
                  <td className="py-3 px-4">Open or close the three-page Corner Guide inside any studio</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-mono text-xs text-[#0F172A] dark:text-[#F8FAFC]">⌘Enter / Ctrl+Enter</td>
                  <td className="py-3 px-4">Run the active studio action immediately</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-mono text-xs text-[#0F172A] dark:text-[#F8FAFC]">Esc</td>
                  <td className="py-3 px-4">Close Search, Guide, or open menus</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 5. Offline Use & Installing Solviqua */}
        <section id="install-offline" className="space-y-5 scroll-mt-24 pt-8 border-t border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)]">
          <h2 className="font-display font-bold text-2xl text-[#0F172A] dark:text-[#F8FAFC]">5. Offline Use &amp; Installing Solviqua</h2>
          <p className="text-[#334155] dark:text-[#CBD5E1]">
            You can install Solviqua directly to your dock or home screen like a native app. Once opened, on-device studios continue working even on airplanes or without an internet connection.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-[#334155] dark:text-[#CBD5E1]">
            <div className="p-5 rounded-xl sq-surface space-y-2">
              <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]">Chrome &amp; Microsoft Edge</h3>
              <p>Open <strong>Settings</strong> in the top bar and click <strong>Install App</strong>, or click the install icon at the right side of your browser address bar.</p>
            </div>
            <div className="p-5 rounded-xl sq-surface space-y-2">
              <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]">Safari on Mac</h3>
              <p>In Safari's menu bar, choose <strong>File → Add to Dock…</strong> to pin Solviqua as a dedicated window.</p>
            </div>
            <div className="p-5 rounded-xl sq-surface space-y-2">
              <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]">Safari on iPhone &amp; iPad</h3>
              <p>Tap the <strong>Share</strong> icon at the bottom of Safari, scroll down, and tap <strong>Add to Home Screen</strong>.</p>
            </div>
            <div className="p-5 rounded-xl sq-surface space-y-2">
              <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-[#F8FAFC]">Chrome on Android</h3>
              <p>Tap the three-dot browser menu and choose <strong>Add to Home screen</strong> or <strong>Install app</strong>.</p>
            </div>
          </div>
        </section>

        {/* 6. Live Studio Directory & Troubleshooting FAQ */}
        <section id="directory-faq" className="space-y-6 scroll-mt-24 pt-8 border-t border-[#E2E8F0] dark:border-[rgba(148,163,184,0.16)]">
          <h2 className="font-display font-bold text-2xl text-[#0F172A] dark:text-[#F8FAFC]">6. Live Studio Directory &amp; Troubleshooting FAQ</h2>

          {studios.length > 0 ? (
            <div className="space-y-3">
              <p className="text-sm text-[#334155] dark:text-[#CBD5E1]">Currently live studios ready to open:</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {studios.map((s) => (
                  <a
                    key={s.slug}
                    href={s.url}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(s.url);
                    }}
                    className="block p-4 rounded-xl sq-surface sq-surface-interactive space-y-1.5"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display font-semibold text-sm text-[#0F172A] dark:text-[#F8FAFC]">{s.name}</span>
                      <span className="font-mono text-xs text-[#64748B] dark:text-[#93C5FD] tabular-nums">{s.sub_tool_count} tabs</span>
                    </div>
                    <p className="text-xs text-[#334155] dark:text-[#CBD5E1]">{s.tagline}</p>
                    <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      {s.primary_category_name} · {s.local_only ? 'Private · On your device' : 'Cloud assisted'}
                    </div>
                  </a>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-5 rounded-xl sq-surface text-sm text-[#334155] dark:text-[#CBD5E1]">
              Studios are being prepared for launch. As each all-in-one studio goes live, it will appear automatically in this directory and in Search.
            </div>
          )}

          <div className="space-y-4 pt-2">
            <h3 className="font-display font-semibold text-lg text-[#0F172A] dark:text-[#F8FAFC]">Common Questions</h3>

            <div className="p-5 rounded-xl sq-surface space-y-1.5">
              <h4 className="font-display font-semibold text-sm text-[#0F172A] dark:text-[#F8FAFC]">What if I have a very large file on mobile?</h4>
              <p className="text-sm text-[#334155] dark:text-[#CBD5E1]">
                Phones have less available browser memory than laptops. If a huge document or video slows down on mobile, close extra background tabs, choose the <strong>Compact</strong> preset, or process the file on desktop for faster memory headroom.
              </p>
            </div>

            <div className="p-5 rounded-xl sq-surface space-y-1.5">
              <h4 className="font-display font-semibold text-sm text-[#0F172A] dark:text-[#F8FAFC]">Why can't a studio open my password-protected or encrypted file?</h4>
              <p className="text-sm text-[#334155] dark:text-[#CBD5E1]">
                Encrypted PDFs, ZIPs, and DRM-protected files require your permission before editing. Unlock the file first with its owner password before combining, compressing, or converting pages.
              </p>
            </div>

            <div className="p-5 rounded-xl sq-surface space-y-1.5">
              <h4 className="font-display font-semibold text-sm text-[#0F172A] dark:text-[#F8FAFC]">Which file formats are supported?</h4>
              <p className="text-sm text-[#334155] dark:text-[#CBD5E1]">
                Each studio checks real file signatures—not just file extensions—so renamed or corrupted files are caught safely. Open any studio's <strong>? Guide</strong> to see its supported formats at a glance.
              </p>
            </div>

            <div className="p-5 rounded-xl sq-surface space-y-1.5">
              <h4 className="font-display font-semibold text-sm text-[#0F172A] dark:text-[#F8FAFC]">How do I clear my saved theme, pins, or recent items?</h4>
              <p className="text-sm text-[#334155] dark:text-[#CBD5E1]">
                All preferences stay strictly in your own browser storage. Clear site data for Solviqua in your browser privacy settings anytime to return to fresh defaults.
              </p>
            </div>
          </div>
        </section>
      </article>
    </div>
  );
};
