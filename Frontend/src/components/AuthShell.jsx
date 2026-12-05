import { Link } from 'react-router-dom';
import BrandMark from './BrandMark';

const AuthShell = ({ activeTab, title, subtitle, children }) => {
  return (
    <div className="min-h-screen grid lg:grid-cols-[1.02fr_1fr]">
      {/* Editorial left panel */}
      <aside className="bg-pine-grid text-[#F5F2EB] px-6 py-8 lg:px-12 lg:py-12 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <BrandMark className="w-9 h-9 text-[#F5F2EB]" />
            <div>
              <span className="block text-base font-semibold tracking-tight text-white">
                Customer Support
              </span>
              <span className="block text-xs text-[#A9C2B6] tracking-wide uppercase">
                Order &amp; Policy Desk
              </span>
            </div>
          </div>

          <div className="mt-10 lg:mt-16 max-w-md">
            <h1 className="font-display text-3xl sm:text-4xl font-medium leading-[1.15] tracking-tight text-white">
              Support that knows your order before you explain it.
            </h1>
            <p className="mt-4 text-sm sm:text-base text-[#C7D7CF] leading-relaxed">
              Check live order status, get answers backed by store policy documents, or hand off directly to a human specialist when a case needs personal review.
            </p>

            <ul className="mt-8 space-y-3 text-sm text-[#DFEAE4]">
              <li className="flex items-start gap-2.5">
                <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#EAB308] shrink-0" aria-hidden="true" />
                <span>Account-scoped order tracking with real-time item and shipment details</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#EAB308] shrink-0" aria-hidden="true" />
                <span>Policy answers grounded in verified shipping, return, and payment guides</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#EAB308] shrink-0" aria-hidden="true" />
                <span>One-step escalation to human support with full conversation context</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Grounded product preview card (hidden on very small mobile to keep form above fold) */}
        <div className="hidden lg:block mt-12 max-w-md rounded-xl border border-white/15 bg-[var(--bg-pine-elevated)] p-4">
          <div className="flex items-center justify-between text-xs text-[#B7CCC1] pb-3 border-b border-white/10">
            <span className="font-mono-code">ORD-1001 · Shipped</span>
            <span className="rounded-full bg-[#265D49] px-2.5 py-0.5 text-[11px] font-medium text-[#D6F3E3]">
              Resolved by AI
            </span>
          </div>
          <p className="mt-3 text-xs text-[#E4EDE8] leading-relaxed">
            “Your Wireless Keyboard and USB-C Hub shipped via standard delivery. Per{' '}
            <span className="font-mono-code text-[#FDE68A]">shipping_policy.md</span>, standard orders arrive within 3–5 business days.”
          </p>
        </div>
      </aside>

      {/* Right form surface */}
      <main className="bg-paper-canvas flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[420px]">
          <nav
            aria-label="Authentication mode"
            className="grid grid-cols-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1 mb-7"
          >
            <Link
              to="/login"
              aria-current={activeTab === 'login' ? 'page' : undefined}
              className={`text-center rounded-md py-2 text-sm font-medium transition-colors ${
                activeTab === 'login'
                  ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs border border-[var(--border-hairline)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Sign in
            </Link>
            <Link
              to="/signup"
              aria-current={activeTab === 'signup' ? 'page' : undefined}
              className={`text-center rounded-md py-2 text-sm font-medium transition-colors ${
                activeTab === 'signup'
                  ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs border border-[var(--border-hairline)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              Create account
            </Link>
          </nav>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-7 shadow-[0_1px_2px_rgba(28,27,24,0.04)]">
            <header className="mb-6">
              <h2 className="font-display text-2xl font-medium tracking-tight text-[var(--ink-primary)]">
                {title}
              </h2>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">{subtitle}</p>
            </header>

            {children}
          </div>
        </div>
      </main>
    </div>
  );
};

export default AuthShell;
