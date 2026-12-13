import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms governing customer pickup orders and independent coffee shop operations on Kafélia.",
};

export default function TermsOfServicePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 space-y-2">
        <h1 className="font-display text-3xl font-bold text-foreground">
          Terms of Service
        </h1>
        <p className="text-sm text-muted">
          Effective Date: December 9, 2026 • Kafélia Platform
        </p>
      </div>

      <Card>
        <CardContent className="space-y-6 p-6 text-sm leading-relaxed text-foreground/90 sm:p-8">
          <section className="space-y-2">
            <h2 className="font-display text-lg font-semibold text-foreground">
              1. Platform Overview
            </h2>
            <p className="text-muted">
              Kafélia provides a shared ordering and storefront management platform
              connecting customers with independent coffee shops. Each registered
              coffee shop operates independently and is responsible for its own menu,
              pricing, ingredients, preparation, and counter pickup service.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-semibold text-foreground">
              2. Orders, COD &amp; Store Pickup
            </h2>
            <p className="text-muted">
              Orders placed through Kafélia are settled via Cash on Delivery (COD) or
              Store Pickup at the selected coffee shop unless otherwise supported in a
              future update. Each order belongs to a single coffee shop, and business
              owners may not place customer orders from their own shop.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-semibold text-foreground">
              3. Accounts &amp; Roles
            </h2>
            <p className="text-muted">
              Authenticated users are responsible for maintaining the security of their
              credentials and using staff invitations, business management tools, and
              event rewards fairly without automated abuse or unauthorized access.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-semibold text-foreground">
              4. Business Lifecycle &amp; Records
            </h2>
            <p className="text-muted">
              Coffee shop owners may pause or permanently close their storefronts at any
              time. Closing a business marks it inactive for new orders while preserving
              historical transaction records.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-semibold text-foreground">
              5. Privacy
            </h2>
            <p className="text-muted">
              Your use of Kafélia is also subject to our{" "}
              <Link href="/privacy" className="font-medium text-accent hover:underline">
                Privacy Policy
              </Link>
              .
            </p>
          </section>
        </CardContent>
      </Card>
    </div>
  );
}
