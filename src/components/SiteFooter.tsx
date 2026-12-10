import { Link } from 'react-router-dom';

export default function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-border-archive bg-surface-low">
      <div className="mx-auto flex max-w-[1360px] flex-col gap-4 px-6 pb-24 pt-8 text-xs text-charcoal-muted sm:flex-row sm:items-center sm:justify-between md:pb-8 lg:px-12">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <img
            src="/assets/logo-smkn6-transparent.png"
            alt="Logo SMKN 6 Jakarta"
            className="h-8 w-8 object-contain"
          />
          <span className="font-serif-editorial text-base text-charcoal">Portofolio</span>
          <span className="hidden h-3 w-px bg-border-archive sm:inline-block" />
          <span>Portofolio &amp; Katalog Game Pembelajaran Bahasa Arab</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Link to="/kredit" className="font-medium text-charcoal transition-colors hover:text-brand-strong">
            Kredit
          </Link>
          <span className="hidden h-3 w-px bg-border-archive sm:inline-block" />
          <span>11 RPL · SMKN 6 Jakarta Selatan</span>
          <span className="hidden h-3 w-px bg-border-archive sm:inline-block" />
          <span>© 2025 SMKN 6 Jakarta</span>
        </div>
      </div>
    </footer>
  );
}
