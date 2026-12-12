import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  Instagram,
  Mail,
  MapPin,
  PackageSearch,
  Send,
} from 'lucide-react';
import {
  FAQ_ITEMS,
  INFO_PAGE_LIST,
  INFO_PAGES,
  STORE_LEGAL_ENTITY,
  type InfoPageSlug,
} from '../data/legalPages';
import { AnalyticsConsent } from './AnalyticsConsent';
import { FourPointStar } from './CelestialDoodles';

interface InfoPageViewProps {
  slug: InfoPageSlug;
  onNavigatePage: (slug: InfoPageSlug) => void;
  onBackToStore: () => void;
}

const CONTACT_TOPICS = [
  'Order Status & Tracking',
  'Size & Wall Placement Help',
  '7-Day Damage Replacement',
  'Order Cancellation (Within 6 hrs)',
  'Bulk / Interior Designer Inquiry',
  'Privacy or Grievance Request',
];

export function InfoPageView({
  slug,
  onNavigatePage,
  onBackToStore,
}: InfoPageViewProps) {
  const page = INFO_PAGES[slug];
  const legalPages = INFO_PAGE_LIST.filter((p) => p.group === 'legal');
  const companyPages = INFO_PAGE_LIST.filter((p) => p.group === 'company');

  // FAQ interactive state
  const [openFaqId, setOpenFaqId] = useState<string>(FAQ_ITEMS[0].id);

  // Contact form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [topic, setTopic] = useState(CONTACT_TOPICS[0]);
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const handleContactSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError('Please enter a valid email address so our studio can reply.');
      return;
    }
    if (trimmedMessage.length < 10) {
      setFormError('Please share a brief message (at least 10 characters) so we can help quickly.');
      return;
    }

    const subject = `BAGABAY — ${topic}${orderNumber.trim() ? ' — ' + orderNumber.trim() : ''}`;
    const body = `Name: ${trimmedName}\nReply email: ${trimmedEmail}\nOrder: ${orderNumber.trim() || 'Not provided'}\n\n${trimmedMessage}`;
    window.location.href = `mailto:${STORE_LEGAL_ENTITY.supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSubmittedRef('email-draft');
  };

  return (
    <div className="lt lt-root min-h-screen bg-[#231F1C] text-[#F7F2E9] flex flex-col">
      {/* Clean Single-Row Top Bar matching Storefront Contract */}
      <header className="sticky top-0 z-30 h-16 bg-[#231F1C]/95 backdrop-blur-sm border-b border-[#F7F2E9]/12">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 h-full flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-1.5 font-display text-xl sm:text-2xl font-extrabold uppercase tracking-[0.02em] leading-none text-[#F7F2E9] hover:text-[#D8BE91] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>BAGABAY</span>
            <FourPointStar className="w-3.5 h-3.5 shrink-0" fill="#D8BE91" />
          </button>

          <nav
            aria-label="Store policies quick navigation"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#F7F2E9]/75"
          >
            {(['privacy-policy', 'terms-and-conditions', 'shipping-policy', 'refund-policy', 'contact-us'] as InfoPageSlug[]).map(
              (navSlug) => {
                const item = INFO_PAGES[navSlug];
                const active = navSlug === slug;
                return (
                  <a
                    key={navSlug}
                    href={item.path}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigatePage(navSlug);
                    }}
                    className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'text-[#D8BE91] font-semibold'
                        : 'hover:text-[#F7F2E9]'
                    }`}
                  >
                    {item.navLabel === 'Refund & Cancellation Policy' ? 'Refunds' : item.navLabel}
                  </a>
                );
              }
            )}
          </nav>

          <button
            type="button"
            onClick={onBackToStore}
            className="min-h-[40px] px-4 rounded-full bg-[#D8BE91] hover:bg-[#71342F] text-[#231F1C] hover:text-[#F7F2E9] font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Store</span>
          </button>
        </div>
      </header>

      {/* Mobile / Tablet Page Switcher */}
      <div className="lg:hidden border-b border-[#F7F2E9]/10 bg-[#111116]">
        <div className="max-w-[1280px] mx-auto px-4 py-3 flex items-center gap-2 overflow-x-auto">
          {INFO_PAGE_LIST.map((item) => {
            const active = item.slug === slug;
            return (
              <button
                key={item.slug}
                type="button"
                onClick={() => onNavigatePage(item.slug)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#D8BE91] text-[#231F1C]'
                    : 'bg-[#1A1A22] text-[#F7F2E9]/80 hover:text-[#F7F2E9]'
                }`}
              >
                {item.navLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Layout: Left Policy Directory Sidebar + Right Editorial Document */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-8 py-10 sm:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Desktop Sidebar Navigation */}
          <aside className="hidden lg:block lg:col-span-3 sticky top-24 space-y-8">
            <div>
              <p className="text-xs font-semibold tracking-[0.12em] uppercase text-[#D8BE91] mb-3">
                Legal &amp; Policies
              </p>
              <nav aria-label="Legal and policy pages" className="space-y-1">
                {legalPages.map((item) => {
                  const active = item.slug === slug;
                  return (
                    <a
                      key={item.slug}
                      href={item.path}
                      aria-current={active ? 'page' : undefined}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigatePage(item.slug);
                      }}
                      className={`block px-3.5 py-2.5 rounded-lg text-sm transition-colors ${
                        active
                          ? 'bg-[#181820] text-[#D8BE91] font-semibold border border-[#D8BE91]/40'
                          : 'text-[#F7F2E9]/75 hover:text-[#F7F2E9] hover:bg-[#302925]'
                      }`}
                    >
                      {item.navLabel}
                    </a>
                  );
                })}
              </nav>
            </div>

            <div>
              <p className="text-xs font-semibold tracking-[0.12em] uppercase text-[#D8BE91] mb-3">
                Studio &amp; Support
              </p>
              <nav aria-label="Company and support pages" className="space-y-1">
                {companyPages.map((item) => {
                  const active = item.slug === slug;
                  return (
                    <a
                      key={item.slug}
                      href={item.path}
                      aria-current={active ? 'page' : undefined}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigatePage(item.slug);
                      }}
                      className={`block px-3.5 py-2.5 rounded-lg text-sm transition-colors ${
                        active
                          ? 'bg-[#181820] text-[#D8BE91] font-semibold border border-[#D8BE91]/40'
                          : 'text-[#F7F2E9]/75 hover:text-[#F7F2E9] hover:bg-[#302925]'
                      }`}
                    >
                      {item.navLabel}
                    </a>
                  );
                })}
              </nav>
            </div>

            <div className="pt-6 border-t border-[#F7F2E9]/12 text-xs text-[#F7F2E9]/65 space-y-1.5 leading-relaxed">
              <p className="font-semibold text-[#F7F2E9]/90">Need quick help?</p>
              <p>
                Email{' '}
                <a
                  href={`mailto:${STORE_LEGAL_ENTITY.supportEmail}`}
                  className="text-[#D8BE91] hover:underline"
                >
                  {STORE_LEGAL_ENTITY.supportEmail}
                </a>
              </p>
              <p>{STORE_LEGAL_ENTITY.supportHours}</p>
            </div>
          </aside>

          {/* Editorial Page Body */}
          <article className="lg:col-span-9 max-w-3xl">
            <header className="pb-8 border-b border-[#F7F2E9]/12">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#F7F2E9]/65 mb-3">
                <span className="text-[#D8BE91] font-semibold">{page.kicker}</span>
                <span aria-hidden="true">·</span>
                <span>BAGABAY India</span>
                <span aria-hidden="true">·</span>
                <span>
                  {page.effectiveDate ? `Effective date: ${page.effectiveDate}` : `Updated ${page.lastUpdated}`}
                </span>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-[#F7F2E9] leading-[1.12] [text-wrap:balance]">
                {page.title}
              </h1>

              <p className="mt-4 text-base sm:text-lg text-[#F7F2E9]/75 leading-relaxed">
                {page.subtitle}
              </p>

              {/* Key Highlights Summary */}
              {page.summaryPoints.length > 0 && (
                <div className="mt-7 p-5 sm:p-6 rounded-xl bg-[#302925] border border-[#F7F2E9]/12">
                  <p className="text-xs font-bold tracking-[0.1em] uppercase text-[#D8BE91] mb-3">
                    At a Glance
                  </p>
                  <ul className="space-y-2 text-sm text-[#F7F2E9]/85 leading-relaxed">
                    {page.summaryPoints.map((point) => (
                      <li key={point} className="flex items-start gap-2.5">
                        <span className="text-[#D8BE91] font-bold mt-0.5" aria-hidden="true">
                          •
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </header>

            {/* Interactive FAQ Section on /faq */}
            {slug === 'faq' && (
              <section aria-label="Frequently asked questions list" className="py-8 space-y-3">
                {FAQ_ITEMS.map((item) => {
                  const isOpen = openFaqId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl bg-[#302925] border border-[#F7F2E9]/12 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                        aria-expanded={isOpen}
                        className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-[#1B1B22] transition-colors cursor-pointer"
                      >
                        <div>
                          <span className="block text-xs text-[#D8BE91] font-medium mb-1">
                            {item.category}
                          </span>
                          <span className="font-display text-base sm:text-lg font-bold text-[#F7F2E9] leading-snug">
                            {item.question}
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-5 h-5 text-[#D8BE91] shrink-0 transition-transform duration-200 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-5 pb-5 pt-1 text-sm sm:text-[15px] text-[#F7F2E9]/80 leading-relaxed border-t border-[#F7F2E9]/10">
                          {item.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </section>
            )}

            {/* Interactive Contact & Support Section on /contact-us */}
            {slug === 'contact-us' && (
              <section aria-label="Contact BAGABAY studio" className="py-8 space-y-8">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-5 rounded-xl bg-[#302925] border border-[#F7F2E9]/12 space-y-2">
                    <Mail className="w-5 h-5 text-[#D8BE91]" />
                    <h2 className="font-display text-base font-bold text-[#F7F2E9]">Email Support</h2>
                    <a
                      href={`mailto:${STORE_LEGAL_ENTITY.supportEmail}`}
                      className="block text-sm text-[#D8BE91] hover:underline break-all"
                    >
                      {STORE_LEGAL_ENTITY.supportEmail}
                    </a>
                    <p className="text-xs text-[#F7F2E9]/65">{STORE_LEGAL_ENTITY.responseSla}</p>
                  </div>

                  <div className="p-5 rounded-xl bg-[#302925] border border-[#F7F2E9]/12 space-y-2">
                    <Clock className="w-5 h-5 text-[#D8BE91]" />
                    <h2 className="font-display text-base font-bold text-[#F7F2E9]">Studio Hours</h2>
                    <p className="text-sm text-[#F7F2E9]/85">Mon – Sat</p>
                    <p className="text-xs text-[#F7F2E9]/65">10:00 AM – 7:00 PM IST</p>
                  </div>

                  <div className="p-5 rounded-xl bg-[#302925] border border-[#F7F2E9]/12 space-y-2">
                    <MapPin className="w-5 h-5 text-[#D8BE91]" />
                    <h2 className="font-display text-base font-bold text-[#F7F2E9]">Shipping Coverage</h2>
                    <p className="text-sm text-[#F7F2E9]/85">Pan-India Fulfillment</p>
                    <p className="text-xs text-[#F7F2E9]/65">Online payments nationwide</p>
                  </div>
                </div>

                {/* Contact Inquiry Form */}
                <div className="p-6 sm:p-8 rounded-xl bg-[#302925] border border-[#F7F2E9]/12">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F7F2E9]">
                    Send Us a Message
                  </h2>
                  <p className="text-sm text-[#F7F2E9]/70 mt-1">
                    Have a question about an order, wall sizing, or custom replacement? Fill out the form below.
                  </p>

                  {submittedRef ? (
                    <div
                      role="status"
                      className="mt-6 p-5 rounded-xl bg-[#231F1C] border border-[#D8BE91]/45 space-y-3"
                    >
                      <div className="flex items-center gap-2.5 text-[#D8BE91] font-bold text-base">
                        <CheckCircle2 className="w-5 h-5 shrink-0" />
                        <span>Your email draft is ready</span>
                      </div>
                      <p className="text-sm text-[#F7F2E9]/80 leading-relaxed">
                        Please send the draft from your email app to contact our studio. Nothing has
                        been submitted through this page. If your email app did not open, email{' '}
                        <a
                          href={`mailto:${STORE_LEGAL_ENTITY.supportEmail}`}
                          className="text-[#D8BE91] underline"
                        >
                          {STORE_LEGAL_ENTITY.supportEmail}
                        </a>
                        .
                      </p>
                      <button
                        type="button"
                        onClick={() => setSubmittedRef(null)}
                        className="text-xs font-bold text-[#D8BE91] hover:text-[#F7F2E9] underline cursor-pointer"
                      >
                        Send another inquiry
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleContactSubmit} noValidate className="mt-6 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="contact-name"
                            className="block text-xs font-semibold text-[#F7F2E9]/80 mb-1.5"
                          >
                            Full Name
                          </label>
                          <input
                            id="contact-name"
                            type="text"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Aarav Sharma"
                            className="w-full h-11 px-3.5 rounded-lg bg-[#231F1C] border border-[#F7F2E9]/20 text-sm text-[#F7F2E9] placeholder:text-[#F7F2E9]/40 focus:outline-none focus:border-[#D8BE91]"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="contact-email"
                            className="block text-xs font-semibold text-[#F7F2E9]/80 mb-1.5"
                          >
                            Email Address
                          </label>
                          <input
                            id="contact-email"
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@example.com"
                            className="w-full h-11 px-3.5 rounded-lg bg-[#231F1C] border border-[#F7F2E9]/20 text-sm text-[#F7F2E9] placeholder:text-[#F7F2E9]/40 focus:outline-none focus:border-[#D8BE91]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="contact-topic"
                            className="block text-xs font-semibold text-[#F7F2E9]/80 mb-1.5"
                          >
                            How can we help?
                          </label>
                          <select
                            id="contact-topic"
                            value={topic}
                            onChange={(e) => setTopic(e.target.value)}
                            className="w-full h-11 px-3.5 rounded-lg bg-[#231F1C] border border-[#F7F2E9]/20 text-sm text-[#F7F2E9] focus:outline-none focus:border-[#D8BE91]"
                          >
                            {CONTACT_TOPICS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="contact-order"
                            className="block text-xs font-semibold text-[#F7F2E9]/80 mb-1.5"
                          >
                            Order Number (Optional)
                          </label>
                          <input
                            id="contact-order"
                            type="text"
                            value={orderNumber}
                            onChange={(e) => setOrderNumber(e.target.value)}
                            placeholder="e.g. BB2612040003"
                            className="w-full h-11 px-3.5 rounded-lg bg-[#231F1C] border border-[#F7F2E9]/20 text-sm text-[#F7F2E9] placeholder:text-[#F7F2E9]/40 focus:outline-none focus:border-[#D8BE91]"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="contact-message"
                          className="block text-xs font-semibold text-[#F7F2E9]/80 mb-1.5"
                        >
                          Message
                        </label>
                        <textarea
                          id="contact-message"
                          required
                          rows={4}
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          placeholder="Share your artwork question, sizing query, or order details..."
                          className="w-full p-3.5 rounded-lg bg-[#231F1C] border border-[#F7F2E9]/20 text-sm text-[#F7F2E9] placeholder:text-[#F7F2E9]/40 focus:outline-none focus:border-[#D8BE91] resize-y"
                        />
                      </div>

                      {formError && (
                        <p role="alert" className="text-xs font-semibold text-[#71342F]">
                          {formError}
                        </p>
                      )}

                      <button
                        type="submit"
                        className="min-h-[44px] px-6 rounded-lg bg-[#D8BE91] hover:bg-[#71342F] text-[#231F1C] hover:text-[#F7F2E9] font-bold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        <span>Open Email Draft</span>
                      </button>
                    </form>
                  )}
                </div>
              </section>
            )}

            {slug === 'privacy-policy' && <AnalyticsConsent />}

            {/* Structured Policy & Editorial Prose Sections */}
            {page.sections.length > 0 && (
              <div className="py-8 space-y-9">
                {page.sections.map((section) => (
                  <section key={section.heading} className="space-y-3.5">
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F7F2E9] tracking-tight">
                      {section.heading}
                    </h2>
                    {section.paragraphs.map((para, idx) => (
                      <p
                        key={idx}
                        className="text-[15px] sm:text-base text-[#F7F2E9]/80 leading-[1.75]"
                      >
                        {para}
                      </p>
                    ))}
                    {section.bullets && section.bullets.length > 0 && (
                      <ul className="space-y-2.5 pt-1 text-[15px] text-[#F7F2E9]/80 leading-relaxed">
                        {section.bullets.map((bullet, idx) => (
                          <li key={idx} className="flex items-start gap-3">
                            <span
                              className="text-[#D8BE91] font-bold mt-0.5 shrink-0"
                              aria-hidden="true"
                            >
                              •
                            </span>
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                ))}
              </div>
            )}

            {/* Bottom Callout Strip */}
            <div className="mt-6 pt-8 border-t border-[#F7F2E9]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#F7F2E9]">
                  Ready to explore our gallery-wrapped stretched canvases?
                </p>
                <p className="text-xs text-[#F7F2E9]/65">
                  Original wall art · Free India shipping on merchandise subtotals of ₹1,499 or more
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {slug !== 'contact-us' && (
                  <button
                    type="button"
                    onClick={() => onNavigatePage('contact-us')}
                    className="min-h-[42px] px-4 rounded-lg border border-[#F7F2E9]/25 hover:border-[#D8BE91] text-sm font-semibold text-[#F7F2E9] hover:text-[#D8BE91] inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <PackageSearch className="w-4 h-4" />
                    <span>Contact Support</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onBackToStore}
                  className="min-h-[42px] px-5 rounded-lg bg-[#D8BE91] hover:bg-[#71342F] text-[#231F1C] hover:text-[#F7F2E9] font-bold text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>Shop Collection</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </article>
        </div>
      </main>

      {/* Clean Consistent Footer */}
      <footer className="bg-[#231F1C] border-t border-[#F7F2E9]/12 py-8">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-[#F7F2E9]/60">
          <p>© {new Date().getFullYear()} BAGABAY. All original artworks reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            {INFO_PAGE_LIST.map((item) => (
              <a
                key={item.slug}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigatePage(item.slug);
                }}
                className={`transition-colors ${
                  item.slug === slug ? 'text-[#D8BE91] font-semibold' : 'hover:text-[#F7F2E9]'
                }`}
              >
                {item.navLabel}
              </a>
            ))}
            <a
              href={STORE_LEGAL_ENTITY.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#D8BE91] transition-colors"
            >
              <Instagram className="w-3.5 h-3.5 text-[#71342F]" />
              <span>{STORE_LEGAL_ENTITY.instagramHandle}</span>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

