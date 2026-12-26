"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Code2, ShieldCheck } from "lucide-react";
import {
  EMPTY_TRACKING_TAGS,
  type TrackingTagsConfig,
} from "@/src/lib/trackingTags";

function StatusBadge({ active }: { active: boolean }) {
  return active ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 uppercase">
      <CheckCircle2 className="h-3 w-3" />
      Active
    </span>
  ) : (
    <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-neutral-500 uppercase">
      Not set
    </span>
  );
}

export function AdminTrackingTagsPanel() {
  const [tags, setTags] = useState<TrackingTagsConfig>(EMPTY_TRACKING_TAGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/admin/tracking", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (data.tags) setTags({ ...EMPTY_TRACKING_TAGS, ...data.tags });
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);

    try {
      const res = await fetch("/api/admin/tracking", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(tags),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Could not save tracking tags.");
        return;
      }
      if (data?.tags) {
        setTags({ ...EMPTY_TRACKING_TAGS, ...data.tags });
      }
      setSaved(true);
      window.setTimeout(() => setSaved(false), 3000);
    } catch {
      setError("Network error while saving tags & verification.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#ECEEF2] bg-white p-6 text-xs text-[#6B7280]">
        Loading tags &amp; verification settings...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {/* 1. Site Ownership Verification */}
      <section className="space-y-4 rounded-2xl border border-[#ECEEF2] bg-white p-6">
        <div className="flex items-center gap-2.5 border-b border-[#ECEEF2] pb-3.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#E11D2E]">
            <ShieldCheck className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="font-sans text-[15px] font-bold text-[#111111]">
              Site Ownership Verification
            </h3>
            <p className="font-sans text-xs text-[#6B7280]">
              Automatically injected into your website&apos;s{" "}
              <code className="rounded bg-[#F6F7F9] px-1 py-0.5 font-mono text-[11px] text-[#111111]">
                &lt;head&gt;
              </code>{" "}
              meta tags for instant verification.
            </p>
          </div>
        </div>

        {/* Google Search Console */}
        <label className="block">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="font-sans text-xs font-semibold text-[#111111]">
              Google Search Console Verification
            </span>
            <StatusBadge active={Boolean(tags.googleSiteVerification)} />
          </div>
          <input
            type="text"
            value={tags.googleSiteVerification}
            onChange={(e) =>
              setTags((prev) => ({
                ...prev,
                googleSiteVerification: e.target.value,
              }))
            }
            placeholder='e.g. a1B2c3D4e5F6... or paste full <meta name="google-site-verification" content="..." />'
            className="h-11 w-full rounded-xl border border-[#ECEEF2] bg-white px-3.5 font-mono text-xs text-[#111111] placeholder:font-sans placeholder:text-[#9CA3AF] focus:border-[#111111] focus:outline-none"
          />
          <p className="mt-1 font-sans text-[11px] text-[#6B7280]">
            Google Search Console → Settings → Ownership verification → HTML
            tag. You can paste either the content token or the entire{" "}
            <span className="font-mono">&lt;meta&gt;</span> tag — we extract it
            automatically.
          </p>
        </label>

        {/* Facebook Domain Verification */}
        <label className="block">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="font-sans text-xs font-semibold text-[#111111]">
              Meta / Facebook Domain Verification
            </span>
            <StatusBadge active={Boolean(tags.facebookDomainVerification)} />
          </div>
          <input
            type="text"
            value={tags.facebookDomainVerification}
            onChange={(e) =>
              setTags((prev) => ({
                ...prev,
                facebookDomainVerification: e.target.value,
              }))
            }
            placeholder='e.g. x9y8z7w6v5... or paste full <meta name="facebook-domain-verification" content="..." />'
            className="h-11 w-full rounded-xl border border-[#ECEEF2] bg-white px-3.5 font-mono text-xs text-[#111111] placeholder:font-sans placeholder:text-[#9CA3AF] focus:border-[#111111] focus:outline-none"
          />
          <p className="mt-1 font-sans text-[11px] text-[#6B7280]">
            Meta Business Settings → Brand Safety → Domains → Meta-tag
            verification.
          </p>
        </label>
      </section>

      {/* 2. Marketing Pixels & Analytics Tags */}
      <section className="space-y-4 rounded-2xl border border-[#ECEEF2] bg-white p-6">
        <div className="flex items-center gap-2.5 border-b border-[#ECEEF2] pb-3.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F6F7F9] text-[#111111]">
            <Code2 className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="font-sans text-[15px] font-bold text-[#111111]">
              Pixels &amp; Analytics Tags
            </h3>
            <p className="font-sans text-xs text-[#6B7280]">
              Runs on public storefront pages only (automatically excluded from
              /admin &amp; POS).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Meta / Facebook Pixel */}
          <label className="block">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="font-sans text-xs font-semibold text-[#111111]">
                Facebook / Meta Pixel ID
              </span>
              <StatusBadge active={Boolean(tags.facebookPixelId)} />
            </div>
            <input
              type="text"
              inputMode="numeric"
              value={tags.facebookPixelId}
              onChange={(e) =>
                setTags((prev) => ({ ...prev, facebookPixelId: e.target.value }))
              }
              placeholder="e.g. 123456789012345"
              className="h-11 w-full rounded-xl border border-[#ECEEF2] bg-white px-3.5 font-mono text-xs text-[#111111] placeholder:font-sans placeholder:text-[#9CA3AF] focus:border-[#111111] focus:outline-none"
            />
            <p className="mt-1 font-sans text-[11px] text-[#6B7280]">
              Meta Events Manager → Data Sources → Dataset / Pixel ID (numbers
              only).
            </p>
          </label>

          {/* Google Tag Manager */}
          <label className="block">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="font-sans text-xs font-semibold text-[#111111]">
                Google Tag Manager (GTM) ID
              </span>
              <StatusBadge active={Boolean(tags.googleTagManagerId)} />
            </div>
            <input
              type="text"
              value={tags.googleTagManagerId}
              onChange={(e) =>
                setTags((prev) => ({
                  ...prev,
                  googleTagManagerId: e.target.value.toUpperCase(),
                }))
              }
              placeholder="e.g. GTM-XXXXXXX"
              className="h-11 w-full rounded-xl border border-[#ECEEF2] bg-white px-3.5 font-mono text-xs text-[#111111] uppercase placeholder:font-sans placeholder:normal-case placeholder:text-[#9CA3AF] focus:border-[#111111] focus:outline-none"
            />
            <p className="mt-1 font-sans text-[11px] text-[#6B7280]">
              Container ID from tagmanager.google.com (starts with{" "}
              <span className="font-mono">GTM-</span>).
            </p>
          </label>

          {/* Google Analytics 4 / Google Tag */}
          <label className="block">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="font-sans text-xs font-semibold text-[#111111]">
                Google Tag / GA4 Measurement ID
              </span>
              <StatusBadge active={Boolean(tags.googleAnalyticsId)} />
            </div>
            <input
              type="text"
              value={tags.googleAnalyticsId}
              onChange={(e) =>
                setTags((prev) => ({
                  ...prev,
                  googleAnalyticsId: e.target.value.toUpperCase(),
                }))
              }
              placeholder="e.g. G-XXXXXXXXXX or AW-123456789"
              className="h-11 w-full rounded-xl border border-[#ECEEF2] bg-white px-3.5 font-mono text-xs text-[#111111] uppercase placeholder:font-sans placeholder:normal-case placeholder:text-[#9CA3AF] focus:border-[#111111] focus:outline-none"
            />
            <p className="mt-1 font-sans text-[11px] text-[#6B7280]">
              GA4 Measurement ID (<span className="font-mono">G-...</span>) or
              Google Ads Tag (<span className="font-mono">AW-...</span>).
            </p>
          </label>

          {/* TikTok Pixel */}
          <label className="block">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="font-sans text-xs font-semibold text-[#111111]">
                TikTok Pixel ID
              </span>
              <StatusBadge active={Boolean(tags.tiktokPixelId)} />
            </div>
            <input
              type="text"
              value={tags.tiktokPixelId}
              onChange={(e) =>
                setTags((prev) => ({ ...prev, tiktokPixelId: e.target.value }))
              }
              placeholder="e.g. C9ABCD1234EFGH5678"
              className="h-11 w-full rounded-xl border border-[#ECEEF2] bg-white px-3.5 font-mono text-xs text-[#111111] placeholder:font-sans placeholder:text-[#9CA3AF] focus:border-[#111111] focus:outline-none"
            />
            <p className="mt-1 font-sans text-[11px] text-[#6B7280]">
              TikTok Ads Manager → Tools → Events → Web Events Pixel ID.
            </p>
          </label>

          {/* Microsoft Clarity */}
          <label className="block sm:col-span-2">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="font-sans text-xs font-semibold text-[#111111]">
                Microsoft Clarity Project ID (Heatmaps &amp; Session Recordings)
              </span>
              <StatusBadge active={Boolean(tags.clarityProjectId)} />
            </div>
            <input
              type="text"
              value={tags.clarityProjectId}
              onChange={(e) =>
                setTags((prev) => ({ ...prev, clarityProjectId: e.target.value }))
              }
              placeholder="e.g. k8m3n4p5q6"
              className="h-11 w-full rounded-xl border border-[#ECEEF2] bg-white px-3.5 font-mono text-xs text-[#111111] placeholder:font-sans placeholder:text-[#9CA3AF] focus:border-[#111111] focus:outline-none"
            />
            <p className="mt-1 font-sans text-[11px] text-[#6B7280]">
              clarity.microsoft.com → Settings → Overview → Project ID (free
              heatmaps &amp; user session replays).
            </p>
          </label>
        </div>

        <div className="flex items-center justify-between border-t border-[#ECEEF2] pt-4">
          {saved ? (
            <span className="font-mono text-xs font-bold text-emerald-700 uppercase">
              Tags &amp; Verification Saved ✓
            </span>
          ) : (
            <span className="font-sans text-[11px] text-[#6B7280]">
              Leave any field blank to disable that tag.
            </span>
          )}

          <button
            type="submit"
            disabled={saving}
            className="h-11 rounded-full bg-[#E11D2E] px-7 font-sans text-xs font-bold text-white transition-colors hover:bg-[#C81626] disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Tags & Verification"}
          </button>
        </div>
      </section>
    </form>
  );
}
