"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertOctagon, Copy, Crop, FileText, PauseCircle, PlayCircle, Repeat } from "lucide-react";
import {
  cancelOwnershipTransferAction,
  closeBusinessPermanentlyAction,
  initiateOwnershipTransferAction,
  togglePauseBusinessAction,
  updateBusinessSettingsAction,
  type BusinessFormState,
} from "@/lib/actions/business";
import { type BusinessStatus } from "@/lib/types/domain";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ImageCropperModal,
  type ImageCropSpec,
} from "@/components/ui/image-cropper-modal";
import { Input, Textarea } from "@/components/ui/input";

const INITIAL_STATE: BusinessFormState = {};

export function SettingsManager({
  business,
  isOwner,
  pendingTransfers,
  verificationDocs,
}: {
  business: {
    id: string;
    name: string;
    tagline: string;
    description: string;
    address: string;
    phone: string;
    contact_email: string;
    logo_url?: string | null;
    cover_image_url?: string | null;
    status: BusinessStatus;
    operating_hours: Record<string, { open?: string; close?: string; closed?: boolean }>;
  };
  isOwner: boolean;
  pendingTransfers: { id: string; to_email: string; expires_at: string }[];
  verificationDocs: { name: string; signedUrl: string | null }[];
}) {
  const router = useRouter();
  const [settingsState, settingsAction, settingsPending] = useActionState(
    updateBusinessSettingsAction.bind(null, business.id),
    INITIAL_STATE
  );
  const [transferState, transferAction, transferPending] = useActionState(
    initiateOwnershipTransferAction.bind(null, business.id),
    INITIAL_STATE
  );
  const [closeState, closeAction, closePending] = useActionState(
    closeBusinessPermanentlyAction.bind(null, business.id),
    INITIAL_STATE
  );
  const [pending, startTransition] = useTransition();
  const [copied, setCopied] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [logoSourceFile, setLogoSourceFile] = useState<File | null>(null);
  const [coverSourceFile, setCoverSourceFile] = useState<File | null>(null);
  const [activeCrop, setActiveCrop] = useState<{
    target: "logo" | "cover";
    file: File;
    spec: ImageCropSpec;
  } | null>(null);

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const LOGO_CROP_SPEC: ImageCropSpec = {
    title: "Crop Business Logo",
    aspect: 1,
    outputWidth: 512,
    outputHeight: 512,
    fileName: "shop-logo.jpg",
  };

  const COVER_CROP_SPEC: ImageCropSpec = {
    title: "Crop Storefront Cover Photo",
    aspect: 16 / 6,
    outputWidth: 1280,
    outputHeight: 480,
    fileName: "shop-cover.jpg",
  };

  useEffect(() => {
    return () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
    };
  }, [logoPreview]);

  useEffect(() => {
    return () => {
      if (coverPreview) URL.revokeObjectURL(coverPreview);
    };
  }, [coverPreview]);

  function assignFileToInput(input: HTMLInputElement | null, file: File) {
    if (!input) return;
    const dt = new DataTransfer();
    dt.items.add(file);
    input.files = dt.files;
  }

  function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoSourceFile(file);
    setActiveCrop({ target: "logo", file, spec: LOGO_CROP_SPEC });
  }

  function handleCoverChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCoverSourceFile(file);
    setActiveCrop({ target: "cover", file, spec: COVER_CROP_SPEC });
  }

  function handleCropApply(croppedFile: File, previewUrl: string) {
    if (!activeCrop) return;
    if (activeCrop.target === "logo") {
      assignFileToInput(logoInputRef.current, croppedFile);
      setLogoPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return previewUrl;
      });
    } else {
      assignFileToInput(coverInputRef.current, croppedFile);
      setCoverPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return previewUrl;
      });
    }
    setActiveCrop(null);
  }

  function handleCropCancel() {
    if (activeCrop?.target === "logo" && !logoPreview && logoInputRef.current) {
      logoInputRef.current.value = "";
    }
    if (activeCrop?.target === "cover" && !coverPreview && coverInputRef.current) {
      coverInputRef.current.value = "";
    }
    setActiveCrop(null);
  }

  const isClosed = business.status === "closed";

  function handlePauseToggle() {
    startTransition(async () => {
      await togglePauseBusinessAction(business.id);
      router.refresh();
    });
  }

  function handleCancelTransfer(transferId: string) {
    startTransition(async () => {
      await cancelOwnershipTransferAction(business.id, transferId);
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      {activeCrop ? (
        <ImageCropperModal
          key={`${activeCrop.target}-${activeCrop.file.name}-${activeCrop.file.lastModified}`}
          file={activeCrop.file}
          spec={activeCrop.spec}
          onCancel={handleCropCancel}
          onApply={handleCropApply}
        />
      ) : null}

      {/* Business Profile & Hours */}
      <Card>
        <CardContent className="space-y-5 p-6">
          <h2 className="font-display text-xl font-bold text-foreground">
            Storefront Profile, Media &amp; Hours
          </h2>

          <form action={settingsAction} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Shop name *</label>
                <Input
                  name="name"
                  required
                  disabled={isClosed}
                  defaultValue={business.name}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Tagline</label>
                <Input
                  name="tagline"
                  disabled={isClosed}
                  defaultValue={business.tagline}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Phone</label>
                <Input
                  name="phone"
                  disabled={isClosed}
                  defaultValue={business.phone}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Contact email</label>
                <Input
                  name="contactEmail"
                  type="email"
                  disabled={isClosed}
                  defaultValue={business.contact_email}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Pickup address</label>
                <Input
                  name="address"
                  disabled={isClosed}
                  defaultValue={business.address}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Description</label>
              <Textarea
                name="description"
                disabled={isClosed}
                defaultValue={business.description}
              />
            </div>

            <div
              id="shop-media"
              className="grid gap-4 rounded-2xl border border-border-warm bg-background p-4 sm:grid-cols-2"
            >
              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground">
                  Business Logo (Shop Avatar)
                </label>
                {logoPreview || business.logo_url ? (
                  <div className="space-y-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={logoPreview ?? business.logo_url ?? ""}
                      alt={`${business.name} logo preview`}
                      className="h-20 w-20 rounded-2xl border border-border-warm object-cover shadow-xs"
                    />
                    {logoPreview ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[11px] font-medium text-accent">
                          Cropped preview ready — click Save Settings to upload.
                        </p>
                        {logoSourceFile ? (
                          <button
                            type="button"
                            onClick={() =>
                              setActiveCrop({
                                target: "logo",
                                file: logoSourceFile,
                                spec: LOGO_CROP_SPEC,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-foreground underline hover:text-accent cursor-pointer"
                          >
                            <Crop className="h-3 w-3" />
                            Re-crop
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-[11px] text-muted">No logo uploaded yet.</p>
                )}
                <input
                  ref={logoInputRef}
                  name="logo"
                  type="file"
                  disabled={isClosed}
                  onChange={handleLogoChange}
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="block w-full text-xs text-muted file:mr-3 file:rounded-xl file:border-0 file:bg-accent-soft file:px-3 file:py-2 file:text-xs file:font-semibold file:text-accent"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground">
                  Storefront Cover Photo (Banner)
                </label>
                {coverPreview || business.cover_image_url ? (
                  <div className="space-y-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={coverPreview ?? business.cover_image_url ?? ""}
                      alt={`${business.name} cover preview`}
                      className="h-24 w-full rounded-xl border border-border-warm object-cover shadow-xs"
                    />
                    {coverPreview ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[11px] font-medium text-accent">
                          Cropped preview ready — click Save Settings to upload.
                        </p>
                        {coverSourceFile ? (
                          <button
                            type="button"
                            onClick={() =>
                              setActiveCrop({
                                target: "cover",
                                file: coverSourceFile,
                                spec: COVER_CROP_SPEC,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-foreground underline hover:text-accent cursor-pointer"
                          >
                            <Crop className="h-3 w-3" />
                            Re-crop
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-[11px] text-muted">No cover photo uploaded yet.</p>
                )}
                <input
                  ref={coverInputRef}
                  name="cover"
                  type="file"
                  disabled={isClosed}
                  onChange={handleCoverChange}
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="block w-full text-xs text-muted file:mr-3 file:rounded-xl file:border-0 file:bg-accent-soft file:px-3 file:py-2 file:text-xs file:font-semibold file:text-accent"
                />
              </div>
            </div>

            {isOwner ? (
              <div className="space-y-2 rounded-2xl border border-border-warm bg-background p-4">
                <label className="text-xs font-semibold flex items-center gap-1.5">
                  <FileText className="h-4 w-4 text-accent" />
                  Private Verification Document (Owner-only private storage)
                </label>
                <input
                  name="verificationDoc"
                  type="file"
                  disabled={isClosed}
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  className="block w-full text-xs text-muted file:mr-3 file:rounded-xl file:border-0 file:bg-surface-muted file:px-3 file:py-2 file:text-xs file:font-semibold text-foreground"
                />
                {verificationDocs.length > 0 ? (
                  <div className="space-y-1 pt-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Uploaded private documents
                    </p>
                    {verificationDocs.map((doc) => (
                      <div key={doc.name} className="text-xs">
                        {doc.signedUrl ? (
                          <a
                            href={doc.signedUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-accent hover:underline"
                          >
                            {doc.name}
                          </a>
                        ) : (
                          <span>{doc.name}</span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Operating Hours
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  "monday",
                  "tuesday",
                  "wednesday",
                  "thursday",
                  "friday",
                  "saturday",
                  "sunday",
                ].map((day) => {
                  const current = business.operating_hours?.[day] ?? {};
                  return (
                    <div
                      key={day}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-warm bg-background px-3 py-2 text-xs"
                    >
                      <span className="w-20 capitalize font-semibold">{day}</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="time"
                          name={`hours_${day}_open`}
                          defaultValue={current.open ?? "08:00"}
                          disabled={isClosed}
                          className="rounded border border-border-warm bg-surface px-1.5 py-1"
                        />
                        <span>–</span>
                        <input
                          type="time"
                          name={`hours_${day}_close`}
                          defaultValue={current.close ?? "18:00"}
                          disabled={isClosed}
                          className="rounded border border-border-warm bg-surface px-1.5 py-1"
                        />
                        <label className="ml-1 flex items-center gap-1">
                          <input
                            type="checkbox"
                            name={`hours_${day}_closed`}
                            defaultChecked={Boolean(current.closed)}
                            disabled={isClosed}
                          />
                          Closed
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {settingsState.error ? (
              <p className="text-xs text-danger">{settingsState.error}</p>
            ) : null}
            {settingsState.success ? (
              <p className="text-xs text-matcha">{settingsState.success}</p>
            ) : null}

            {!isClosed ? (
              <Button type="submit" disabled={settingsPending}>
                {settingsPending ? "Saving..." : "Save Business Settings"}
              </Button>
            ) : null}
          </form>
        </CardContent>
      </Card>

      {/* Lifecycle Controls */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-4 p-6">
            <h2 className="font-display text-lg font-bold text-foreground">
              Storefront Availability
            </h2>
            <p className="text-xs leading-relaxed text-muted">
              Pausing temporarily disables new pickup orders while keeping your menu
              and history intact. You can reopen a paused storefront anytime.
            </p>
            {!isClosed ? (
              <Button
                variant={business.status === "paused" ? "primary" : "outline"}
                onClick={handlePauseToggle}
                disabled={pending}
              >
                {business.status === "paused" ? (
                  <>
                    <PlayCircle className="h-4 w-4" />
                    Reopen Storefront
                  </>
                ) : (
                  <>
                    <PauseCircle className="h-4 w-4" />
                    Pause Storefront
                  </>
                )}
              </Button>
            ) : (
              <p className="text-xs font-semibold text-danger">
                This business is permanently closed and cannot be reopened.
              </p>
            )}
          </CardContent>
        </Card>

        {isOwner ? (
          <Card>
            <CardContent className="space-y-4 p-6">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent">
                <Repeat className="h-4 w-4" />
                Transfer Ownership
              </div>
              <p className="text-xs leading-relaxed text-muted">
                Send an ownership transfer invitation. The recipient must sign in and
                explicitly accept before ownership changes.
              </p>
              {!isClosed ? (
                <form action={transferAction} className="space-y-3">
                  <Input
                    name="toEmail"
                    type="email"
                    required
                    placeholder="Recipient Kafélia email"
                  />
                  {transferState.error ? (
                    <p className="text-xs text-danger">{transferState.error}</p>
                  ) : null}
                  {transferState.transferUrl ? (
                    <div className="rounded-xl border border-matcha/30 bg-matcha-soft p-3 space-y-2">
                      <p className="text-xs font-semibold text-matcha">
                        {transferState.success}
                      </p>
                      <div className="flex items-center gap-2">
                        <input
                          readOnly
                          value={transferState.transferUrl}
                          className="w-full rounded-lg border border-border-warm bg-surface px-2.5 py-1.5 font-mono text-[11px]"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            navigator.clipboard.writeText(transferState.transferUrl!);
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                          }}
                        >
                          <Copy className="h-3.5 w-3.5" />
                          {copied ? "Copied" : "Copy"}
                        </Button>
                      </div>
                    </div>
                  ) : null}
                  <Button type="submit" variant="outline" disabled={transferPending}>
                    {transferPending ? "Creating link..." : "Initiate Transfer"}
                  </Button>
                </form>
              ) : null}

              {pendingTransfers.length > 0 ? (
                <div className="space-y-2 border-t border-border-warm pt-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                    Pending Transfers
                  </p>
                  {pendingTransfers.map((tr) => (
                    <div
                      key={tr.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border-warm bg-background px-3 py-2 text-xs"
                    >
                      <span>To: {tr.to_email}</span>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={pending}
                        onClick={() => handleCancelTransfer(tr.id)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        ) : null}
      </div>

      {/* Permanent Closure (Owner only) */}
      {isOwner && !isClosed ? (
        <Card className="border-danger/35">
          <CardContent className="space-y-4 p-6">
            <div className="flex items-center gap-2 text-sm font-bold text-danger">
              <AlertOctagon className="h-5 w-5" />
              Permanently Close Business
            </div>
            <p className="text-xs leading-relaxed text-muted">
              Permanent closure retires your public storefront and prevents future
              orders. All historical orders, cash payment receipts, and inventory logs
              are preserved and never deleted. This action cannot be undone.
            </p>
            <form action={closeAction} className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Input
                name="confirmName"
                required
                placeholder={`Type "${business.name}" to confirm`}
                className="sm:max-w-sm"
              />
              <Button type="submit" variant="danger" disabled={closePending}>
                {closePending ? "Closing..." : "Permanently Close Business"}
              </Button>
            </form>
            {closeState.error ? (
              <p className="text-xs text-danger">{closeState.error}</p>
            ) : null}
            {closeState.success ? (
              <p className="text-xs text-matcha">{closeState.success}</p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
