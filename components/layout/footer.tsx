import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-border-warm bg-surface/80">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/kafelia-logo.png"
            alt="Kafélia"
            className="h-10 w-auto rounded-xl object-contain shadow-sm"
          />
          <div>
            <p className="font-display text-base font-semibold text-foreground">
              Kafélia
            </p>
            <p className="text-xs text-muted">
              Specialty coffee &amp; food marketplace • COD &amp; Store Pickup
            </p>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-5 text-sm text-muted">
          <Link href="/shops" className="hover:text-foreground transition-colors">
            Coffee Shops
          </Link>
          <Link href="/events" className="hover:text-foreground transition-colors">
            Events &amp; Borders
          </Link>
          <Link href="/orders" className="hover:text-foreground transition-colors">
            Pickup Orders
          </Link>
          <Link href="/business" className="hover:text-foreground transition-colors">
            For Coffee Shops
          </Link>
          <Link href="/report" className="hover:text-foreground transition-colors">
            Report a Bug
          </Link>
          <Link href="/privacy" className="hover:text-foreground transition-colors">
            Privacy Policy
          </Link>
          <Link href="/terms" className="hover:text-foreground transition-colors">
            Terms of Service
          </Link>
        </nav>
      </div>
    </footer>
  );
}
