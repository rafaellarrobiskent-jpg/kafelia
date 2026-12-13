"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Star, Trash2 } from "lucide-react";
import {
  deleteShopReviewAction,
  submitShopReviewAction,
  type ReviewFormState,
} from "@/lib/actions/reviews";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";

export type ShopReviewItem = {
  id: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  updatedAt: string;
};

const INITIAL_STATE: ReviewFormState = {};

export function ShopReviews({
  businessId,
  shopSlug,
  reviews,
  currentUserId,
  isOwnShop,
}: {
  businessId: string;
  shopSlug: string;
  reviews: ShopReviewItem[];
  currentUserId: string | null;
  isOwnShop: boolean;
}) {
  const router = useRouter();
  const existingMine = currentUserId
    ? reviews.find((r) => r.userId === currentUserId) ?? null
    : null;

  const [rating, setRating] = useState<number>(existingMine?.rating ?? 5);
  const [hovered, setHovered] = useState<number | null>(null);
  const [deleting, startDelete] = useTransition();

  const [state, action, pending] = useActionState(
    submitShopReviewAction.bind(null, businessId),
    INITIAL_STATE
  );

  const avgRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : null;

  function handleDeleteMine() {
    startDelete(async () => {
      await deleteShopReviewAction(businessId);
      router.refresh();
    });
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">
            Customer Feedback
          </p>
          <h2 className="font-display text-2xl font-bold text-foreground">
            Ratings &amp; Reviews
          </h2>
        </div>

        {avgRating !== null ? (
          <div className="inline-flex items-center gap-2 rounded-2xl border border-border-warm bg-surface px-4 py-2 text-sm">
            <Star className="h-4 w-4 fill-warning text-warning" />
            <span className="font-mono font-bold text-foreground">
              {avgRating.toFixed(1)}
            </span>
            <span className="text-xs text-muted">
              ({reviews.length} {reviews.length === 1 ? "rating" : "ratings"})
            </span>
          </div>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-[0.95fr_1.25fr]">
        {/* Rating form */}
        <Card>
          <CardContent className="space-y-4 p-5 sm:p-6">
            <h3 className="font-display text-lg font-bold text-foreground">
              {existingMine ? "Update Your Rating" : "Rate This Coffee Shop"}
            </h3>

            {!currentUserId ? (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-muted">
                  Sign in with your customer account to rate this coffee shop and leave a
                  review.
                </p>
                <Link
                  href={`/login?next=${encodeURIComponent(`/shops/${shopSlug}`)}`}
                  className="inline-flex h-9 items-center rounded-xl bg-accent px-4 text-xs font-semibold text-white hover:bg-accent-hover transition-colors"
                >
                  Sign in to rate
                </Link>
              </div>
            ) : isOwnShop ? (
              <p className="text-xs leading-relaxed text-muted">
                You own this coffee shop. Only customers can submit ratings and reviews
                for your store.
              </p>
            ) : (
              <form action={action} className="space-y-4">
                <input type="hidden" name="rating" value={rating} />

                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-foreground">
                    Your Rating
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = star <= (hovered ?? rating);
                      return (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          onMouseEnter={() => setHovered(star)}
                          onMouseLeave={() => setHovered(null)}
                          className="rounded-lg p-1 transition-transform hover:scale-110 cursor-pointer"
                          aria-label={`Rate ${star} out of 5 stars`}
                        >
                          <Star
                            className={`h-6 w-6 ${
                              active
                                ? "fill-warning text-warning"
                                : "text-border-warm"
                            }`}
                          />
                        </button>
                      );
                    })}
                    <span className="ml-2 text-xs font-semibold text-muted">
                      {rating} / 5
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="shop-review-comment"
                    className="text-xs font-semibold text-foreground"
                  >
                    Review (optional)
                  </label>
                  <Textarea
                    id="shop-review-comment"
                    name="comment"
                    maxLength={500}
                    defaultValue={existingMine?.comment ?? ""}
                    placeholder="Share what you liked about the drinks, food, or service..."
                    rows={3}
                  />
                </div>

                {state.error ? (
                  <p className="text-xs text-danger">{state.error}</p>
                ) : null}
                {state.success ? (
                  <p className="text-xs text-matcha">{state.success}</p>
                ) : null}

                <div className="flex flex-wrap items-center gap-2">
                  <Button type="submit" size="sm" disabled={pending}>
                    {pending
                      ? "Saving..."
                      : existingMine
                        ? "Update Rating"
                        : "Submit Rating"}
                  </Button>
                  {existingMine ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={deleting}
                      onClick={handleDeleteMine}
                      className="text-danger border-danger/30 hover:bg-danger-soft"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </Button>
                  ) : null}
                </div>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Reviews list */}
        <Card>
          <CardContent className="space-y-4 p-5 sm:p-6">
            <h3 className="font-display text-lg font-bold text-foreground">
              Customer Reviews ({reviews.length})
            </h3>

            {reviews.length === 0 ? (
              <p className="text-sm text-muted">
                No ratings yet. Be the first customer to rate this coffee shop!
              </p>
            ) : (
              <div className="space-y-3">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-border-warm bg-background p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        {rev.authorName}
                        {rev.userId === currentUserId ? (
                          <span className="ml-1.5 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">
                            You
                          </span>
                        ) : null}
                      </span>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`h-3.5 w-3.5 ${
                              s <= rev.rating
                                ? "fill-warning text-warning"
                                : "text-border-warm"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    {rev.comment ? (
                      <p className="text-xs leading-relaxed text-muted">
                        {rev.comment}
                      </p>
                    ) : null}
                    <p className="text-[10px] text-muted/80">
                      {new Date(rev.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
