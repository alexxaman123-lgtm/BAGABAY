import { useState, type FormEvent } from 'react';
import { FAQ_ITEMS, INFO_PAGE_LIST, INFO_PAGES, STORE_LEGAL_ENTITY, type InfoPageSlug } from '../data/legalPages';
import { AnalyticsConsent } from './AnalyticsConsent';

const CONTACT_TOPICS = [
  'Order Status & Tracking',
  'Size & Wall Placement Help',
  '7-Day Damage Replacement',
  'Order Cancellation (Within 6 hrs)',
  'Bulk / Interior Designer Inquiry',
  'Privacy or Grievance Request',
];

/** Policy, help and company pages. They sit inside the storefront, so header, cart and footer are the same everywhere. */
export function InfoPageView({ slug }: { slug: InfoPageSlug }) {
  const page = INFO_PAGES[slug];
  return <div className="reading policy-page">
    <nav className="page-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><span aria-current="page">{page.navLabel}</span></nav>
    <div className="policy">
      <nav aria-label="Help and policies">{INFO_PAGE_LIST.map(item => <a key={item.slug} href={item.path} aria-current={item.slug === slug ? 'page' : undefined}>{item.navLabel}</a>)}</nav>
      <article className="reading-body">
        <header>
          <h1>{page.title}</h1>
          <p className="lede">{page.subtitle}</p>
          <p className="meta">{page.effectiveDate ? `Effective date: ${page.effectiveDate}` : `Updated ${page.lastUpdated}`}</p>
          {page.summaryPoints.length > 0 && <ul className="points">{page.summaryPoints.map(point => <li key={point}>{point}</li>)}</ul>}
        </header>
        {slug === 'faq' && <section className="reading-faq" aria-label="Frequently asked questions">{FAQ_ITEMS.map(item => <details key={item.id}><summary>{item.question}</summary><p>{item.answer}</p></details>)}</section>}
        {slug === 'contact-us' && <Contact />}
        {slug === 'privacy-policy' && <AnalyticsConsent />}
        {page.sections.map(section => <section key={section.heading}>
          <h2>{section.heading.replace(/^\d+\.\s*/, '')}</h2>
          {section.paragraphs.map((text, i) => <p key={i}>{text}</p>)}
          {section.bullets && section.bullets.length > 0 && <ul>{section.bullets.map((bullet, i) => <li key={i}>{bullet}</li>)}</ul>}
        </section>)}
      </article>
    </div>
  </div>;
}

function Contact() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [topic, setTopic] = useState(CONTACT_TOPICS[0]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [drafted, setDrafted] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const sender = name.trim(), reply = email.trim(), text = message.trim(), order = orderNumber.trim();
    if (sender.length < 2) return setError('Please enter your full name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reply)) return setError('Please enter a valid email address so our studio can reply.');
    if (text.length < 10) return setError('Please share a brief message (at least 10 characters) so we can help quickly.');
    const subject = `BAGABAY — ${topic}${order ? ' — ' + order : ''}`;
    const body = `Name: ${sender}\nReply email: ${reply}\nOrder: ${order || 'Not provided'}\n\n${text}`;
    window.location.href = `mailto:${STORE_LEGAL_ENTITY.supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setDrafted(true);
  };

  const address = <a href={`mailto:${STORE_LEGAL_ENTITY.supportEmail}`}>{STORE_LEGAL_ENTITY.supportEmail}</a>;
  return <section aria-label="Contact BagaBay">
    <p><a href="#track-order" className="solid-link">Track your order</a></p>
    <p>Email {address}. {STORE_LEGAL_ENTITY.responseSla}.<br />Studio hours: {STORE_LEGAL_ENTITY.supportHours}.</p>
    <h2>Send us a message</h2>
    {drafted ? <div role="status">
      <p><strong>Your email draft is ready.</strong> Please send the draft from your email app to contact our studio. Nothing has been submitted through this page. If your email app did not open, email {address}.</p>
      <p><button type="button" className="inline" onClick={() => setDrafted(false)}>Write another message</button></p>
    </div> : <form onSubmit={submit} noValidate>
      <label>Full name<input id="contact-name" type="text" autoComplete="name" required value={name} onChange={e => setName(e.target.value)} /></label>
      <label>Email address<input id="contact-email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label>How can we help?<select id="contact-topic" value={topic} onChange={e => setTopic(e.target.value)}>{CONTACT_TOPICS.map(t => <option key={t} value={t}>{t}</option>)}</select></label>
      <label>Order number (optional)<input id="contact-order" type="text" value={orderNumber} onChange={e => setOrderNumber(e.target.value)} placeholder="e.g. BB2612040003" /></label>
      <label className="wide">Message<textarea id="contact-message" required rows={5} value={message} onChange={e => setMessage(e.target.value)} /></label>
      {error && <p role="alert" className="wide">{error}</p>}
      <button type="submit">Open email draft</button>
    </form>}
  </section>;
}
