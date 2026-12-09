export default function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-border-archive bg-surface-low">
      <div className="mx-auto flex max-w-[1360px] flex-col gap-4 px-6 py-8 font-mono-tabular text-xs text-charcoal-muted sm:flex-row sm:items-center sm:justify-between lg:px-12">
        <div className="flex items-center gap-3">
          <img src="/assets/logo-ebonam-96.png" alt="" className="h-8 w-8 object-contain" />
          <span>ebonam — 11 RPL SMKN 6 Jakarta</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>THESIS-REF: SMKN6-JKT-RPL-2025</span>
          <span className="hidden h-3 w-px bg-border-archive sm:inline-block" />
          <span>© 2025 SMKN 6 Jakarta</span>
        </div>
      </div>
    </footer>
  );
}
