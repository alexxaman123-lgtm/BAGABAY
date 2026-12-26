import { useEffect, useRef, type MouseEvent, type Ref } from 'react';
import { Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { plainClick } from '../gallery/plainClick';
import './SiteHeader.css';

interface SiteHeaderProps {
  links: { label: string; path: string }[];
  onNavigatePath: (path: string) => void;
  onHome: () => void;
  menuOpen: boolean;
  onMenu: () => void;
  onSearch: (event: MouseEvent<HTMLButtonElement>) => void;
  onAccount: () => void;
  onCart: () => void;
  savedCount: number;
  cartCount: number;
  badge: Ref<HTMLSpanElement>;
}

/**
 * One header for every page. At the top of a page it lies flat and clear on the wall; once the page moves it draws in and
 * becomes a floating sheet of glass. Only an attribute changes on scroll, so nothing re-renders and nothing reflows.
 */
export function SiteHeader({ links, onNavigatePath, onHome, menuOpen, onMenu, onSearch, onAccount, onCart, savedCount, cartCount, badge }: SiteHeaderProps) {
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    let frame = 0, floating = false;
    const read = () => {
      frame = 0;
      // An open product scrolls inside its own sheet, above the page it was chosen on.
      const sheet = document.querySelector('.gp[data-over]:not([data-leaving])');
      const y = sheet ? sheet.scrollTop : window.scrollY;
      const next = floating ? y > 8 : y > 24; // a little slack, so resting near the edge never flickers
      if (next !== floating) { floating = next; header.current?.toggleAttribute('data-float', next); }
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(read); };
    const pages = new MutationObserver(queue); // a product opening or closing changes what is being scrolled
    const shell = header.current?.parentElement;
    if (shell) pages.observe(shell, { childList: true });
    const leaving = new MutationObserver(queue); // and it is the page again from the moment a product starts to close
    if (shell) leaving.observe(shell, { subtree: true, attributeFilter: ['data-leaving'] });
    document.addEventListener('scroll', queue, { capture: true, passive: true });
    queue();
    return () => { cancelAnimationFrame(frame); pages.disconnect(); leaving.disconnect(); document.removeEventListener('scroll', queue, { capture: true }); };
  }, []);
  const follow = (path: string) => (event: MouseEvent) => { if (plainClick(event)) { event.preventDefault(); onNavigatePath(path); } };

  return <header className="hdr" ref={header} data-open={menuOpen || undefined}>
    <a href="/" className="hdr-mark" onClick={event => { if (plainClick(event)) { event.preventDefault(); onHome(); } }}>BAGABAY</a>
    <nav className="hdr-nav" aria-label="Main">
      {links.map(link => <a key={link.path} href={link.path} onClick={follow(link.path)}>{link.label}</a>)}
    </nav>
    <div className="hdr-tools">
      <button type="button" onClick={onSearch} aria-label="Search artworks"><Search size={19} strokeWidth={1.6} /></button>
      <button type="button" onClick={onAccount} aria-label={`Open account and wishlist (${savedCount} saved)`}>
        <User size={20} strokeWidth={1.6} />{savedCount > 0 && <span className="hdr-count">{savedCount}</span>}
      </button>
      <button type="button" className="hdr-bag" onClick={onCart} aria-label={`Open shopping bag with ${cartCount} items`}>
        <ShoppingBag size={19} strokeWidth={1.6} /><span ref={badge} className="hdr-count" data-empty={cartCount === 0 || undefined}>{cartCount}</span>
      </button>
      <button type="button" className="hdr-menu" onClick={onMenu} aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen}>
        {menuOpen ? <X size={21} strokeWidth={1.6} /> : <Menu size={21} strokeWidth={1.6} />}
      </button>
    </div>
  </header>;
}
