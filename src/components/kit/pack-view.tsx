"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatDateTime } from "@/lib/format";
import type { Kit, SupportTotals } from "@/lib/kits/model";
import { packUrls, PLATFORM_STATUSES, PLATFORMS, rejectionTips, STATUS_LABEL, type Platform, type PlatformId, type PlatformStatus } from "@/lib/kits/platforms";
import { EmptyState } from "../empty-state";
import { Icon } from "../icon";
import { useToast } from "../toast";
import { useSession } from "../wallet/wallet-providers";
import { Field } from "./field";

export const STATUS_CHIP: Record<PlatformStatus, string> = {
  "not-submitted": "ck-level ck-level-check",
  submitted: "ck-level ck-level-supports",
  approved: "ck-level ck-level-strong",
  rejected: "ck-level ck-level-against",
};

async function patchPack(id: string, body: object): Promise<{ kit?: Kit; error?: string }> {
  const res = await fetch(`/api/kits/${id}/pack`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return (await res.json()) as { kit?: Kit; error?: string };
}

export function PackView({ id }: { id: string }) {
  const { lead } = useSession();
  const [kit, setKit] = useState<Kit | null>(null);
  const [totals, setTotals] = useState<SupportTotals | null>(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState<PlatformId>("coingecko");
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    let live = true;
    (async () => {
      const res = await fetch(`/api/kits/${id}`);
      const body = (await res.json()) as { kit?: Kit };
      if (!live) return;
      if (!res.ok || !body.kit) return setFailed(true);
      setKit(body.kit);
      setOrigin(window.location.origin);
      if (body.kit.status === "recorded") {
        const s = await fetch(`/api/kits/${id}/support`);
        if (s.ok && live) setTotals(((await s.json()) as { totals: SupportTotals }).totals);
      }
    })().catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [id]);

  if (failed) {
    return <EmptyState icon="search" title="We couldn’t find this kit" text="Check the link, or connect the lead wallet if the kit isn’t recorded yet." />;
  }
  if (!kit) {
    return (
      <p className="body m-0 flex items-center gap-3 text-muted">
        <Icon name="loader-circle" className="ck-spin" />
        Loading your pack…
      </p>
    );
  }
  if (kit.status !== "recorded") {
    return (
      <EmptyState
        icon="shield-check"
        title="Record your kit first"
        text="The submission pack links to your kit’s fingerprint on Solana, so record the kit before you send any requests."
        action={
          <Link href={`/kit/new?token=${kit.mint}&step=5`} className="su-btn su-btn-primary su-btn-md">
            Go to recording
          </Link>
        }
      />
    );
  }

  const isLead = lead === kit.lead;
  const urls = packUrls(kit, origin);
  const token = kit.report.token;
  const platform = PLATFORMS.find((p) => p.id === active)!;

  return (
    <>
      <header className="flex flex-col gap-2">
        <p className="caption m-0 text-muted">
          Submission pack · {token?.name ?? "Token"}
          {token?.symbol ? ` (${token.symbol})` : ""}
        </p>
        <h1 className="heading-1 m-0 text-[clamp(24px,3.2vw+14px,40px)] leading-[1.1] text-balance">Send your request to each listing site</h1>
        <p className="body m-0 text-muted">Copy each field into the site’s form. Then mark where you are so you can track it.</p>
      </header>

      <EvidencePackCard kit={kit} urls={urls} isLead={isLead} onKit={setKit} />

      {!isLead && (
        <p className="body m-0 flex items-start gap-2 text-muted">
          <Icon name="info" className="mt-0.5 shrink-0" />
          Connect the lead wallet in the kit wizard to track progress here.
        </p>
      )}

      <PlatformTabs kit={kit} active={active} onChange={setActive} />
      <div role="tabpanel" id={`panel-${platform.id}`} aria-labelledby={`tab-${platform.id}`}>
        <PlatformPanel key={platform.id} kit={kit} platform={platform} urls={urls} totals={totals} isLead={isLead} onKit={setKit} />
      </div>
      <p className="ck-help">Listing sites make their own decisions. Lithos can’t guarantee approval.</p>
    </>
  );
}

function EvidencePackCard({ kit, urls, isLead, onKit }: { kit: Kit; urls: ReturnType<typeof packUrls>; isLead: boolean; onKit: (k: Kit) => void }) {
  const toast = useToast();
  const [post, setPost] = useState(kit.pack?.announcementUrl ?? "");
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    setError(undefined);
    try {
      const body = await patchPack(kit.id, { announcementUrl: post });
      if (!body.kit) return setError(body.error ?? "We couldn’t save the link.");
      onKit(body.kit);
      toast({ title: "Saved", message: "The post link is now in every request." });
    } catch {
      setError("Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="su-card gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="heading-2 m-0">Your evidence pack</h2>
          <p className="body m-0 text-muted">Recorded on Solana {kit.recordedAt ? formatDateTime(kit.recordedAt) : ""}. Reviewers can open every link below.</p>
        </div>
        <a href={`/api/kits/${kit.id}/pdf`} className="su-btn su-btn-primary su-btn-md" target="_blank" rel="noopener">
          <Icon name="download" size={18} />
          PDF evidence report
        </a>
      </div>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        <li>
          <a href={urls.report} target="_blank" rel="noopener" className="su-chip su-chip-neutral no-underline">
            <Icon name="file-text" size={16} />
            Evidence report
          </a>
        </li>
        <li>
          <a href={urls.links} target="_blank" rel="noopener" className="su-chip su-chip-neutral no-underline">
            <Icon name="link" size={16} />
            Official-links page
          </a>
        </li>
        {urls.tx && (
          <li>
            <a href={urls.tx} target="_blank" rel="noopener noreferrer" className="su-chip su-chip-neutral no-underline">
              <Icon name="shield-check" size={16} />
              Fingerprint transaction
            </a>
          </li>
        )}
      </ul>
      {isLead ? (
        <div className="flex flex-col gap-2">
          <Field
            label="Your verification post on X"
            placeholder="https://x.com/yourtoken/status/…"
            hint="Post from your new X account with a link to your official-links page, then paste the post’s link here. CoinGecko asks for it."
            value={post}
            onChange={(e) => setPost(e.target.value)}
            error={error}
            inputMode="url"
          />
          <button type="button" className="su-btn su-btn-secondary su-btn-md self-start" onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save post link"}
          </button>
        </div>
      ) : (
        kit.pack?.announcementUrl && (
          <p className="label m-0 [overflow-wrap:anywhere]">
            Verification post:{" "}
            <a className="su-link" href={kit.pack.announcementUrl} target="_blank" rel="noopener noreferrer">
              {kit.pack.announcementUrl}
            </a>
          </p>
        )
      )}
    </section>
  );
}

function PlatformTabs({ kit, active, onChange }: { kit: Kit; active: PlatformId; onChange: (id: PlatformId) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  function onKey(e: React.KeyboardEvent, i: number) {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + PLATFORMS.length) % PLATFORMS.length;
    refs.current[n]?.focus();
    onChange(PLATFORMS[n].id);
  }
  return (
    <div role="tablist" aria-label="Listing sites" className="su-tabs">
      {PLATFORMS.map((p, i) => {
        const status = kit.pack?.platforms[p.id]?.status ?? "not-submitted";
        const on = p.id === active;
        return (
          <button
            key={p.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={`tab-${p.id}`}
            type="button"
            role="tab"
            aria-selected={on}
            aria-controls={`panel-${p.id}`}
            tabIndex={on ? 0 : -1}
            className="su-tab inline-flex items-center gap-2"
            onClick={() => onChange(p.id)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {p.name}
            {status !== "not-submitted" && <span className="su-chip-dot" aria-label={STATUS_LABEL[status]} role="img" />}
          </button>
        );
      })}
    </div>
  );
}

function PlatformPanel({
  kit,
  platform,
  urls,
  totals,
  isLead,
  onKit,
}: {
  kit: Kit;
  platform: Platform;
  urls: ReturnType<typeof packUrls>;
  totals: SupportTotals | null;
  isLead: boolean;
  onKit: (k: Kit) => void;
}) {
  const toast = useToast();
  const track = kit.pack?.platforms[platform.id];
  const status = track?.status ?? "not-submitted";
  const checks = new Set(track?.checks ?? []);
  const [note, setNote] = useState(track?.note ?? "");
  const [busy, setBusy] = useState(false);
  const fields = platform.fields(kit, urls, kit.pack?.announcementUrl ?? null);

  async function update(body: object, done?: string) {
    setBusy(true);
    try {
      const res = await patchPack(kit.id, { platform: platform.id, ...body });
      if (res.kit) {
        onKit(res.kit);
        if (done) toast({ title: done });
      } else toast({ title: "Couldn’t save", message: res.error });
    } catch {
      toast({ title: "Couldn’t save", message: "Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: `${label} copied` });
    } catch {
      toast({ title: "Couldn’t copy", message: "Select the text and copy it instead." });
    }
  }

  return (
    <section className="su-card gap-6 p-[clamp(20px,4vw,32px)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="heading-2 m-0">{platform.name}</h2>
          <p className="ck-help">{platform.cost}</p>
        </div>
        <span className={STATUS_CHIP[status]}>{STATUS_LABEL[status]}</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-2">
          <h3 className="caption m-0 text-muted">What they ask for</h3>
          <ul className="body m-0 flex flex-col gap-1 pl-5">
            {platform.asks.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="caption m-0 text-muted">How to submit</h3>
          <ol className="body m-0 flex flex-col gap-1 pl-5">
            {platform.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <a href={platform.guide.url} target="_blank" rel="noopener noreferrer" className="su-link label inline-flex items-center gap-1 self-start">
            {platform.guide.label}
            <Icon name="external-link" size={16} />
          </a>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="caption m-0 text-muted">Fields to copy</h3>
        {fields.map((f) => (
          <div key={f.label} className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="label">{f.label}</span>
              <button type="button" className="su-btn su-btn-ghost su-btn-sm" onClick={() => copy(f.value, f.label)} aria-label={`Copy ${f.label}`}>
                <Icon name="copy" size={16} />
                Copy
              </button>
            </div>
            <pre className={`ck-message ${f.long ? "" : "py-2"}`}>{f.value || "—"}</pre>
          </div>
        ))}
        {platform.id === "coingecko" && !kit.pack?.announcementUrl && (
          <p className="ck-help">Add your verification post link above. CoinGecko asks for a post from your new official account.</p>
        )}
      </div>

      {isLead && (
        <>
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="caption mb-2 p-0 text-muted">Checklist</legend>
            {platform.checks.map((c) => (
              <label key={c.id} className="su-choice su-checkbox">
                <input
                  type="checkbox"
                  checked={checks.has(c.id)}
                  disabled={busy}
                  onChange={(e) => {
                    const next = new Set(checks);
                    if (e.target.checked) next.add(c.id);
                    else next.delete(c.id);
                    void update({ checks: [...next] });
                  }}
                />
                <span className="su-choice-box" aria-hidden="true">
                  <Icon name="check" size={16} />
                </span>
                {c.label}
              </label>
            ))}
          </fieldset>

          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="caption mb-2 p-0 text-muted">Status</legend>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {PLATFORM_STATUSES.map((st) => (
                <label key={st} className="su-choice su-radio">
                  <input type="radio" name={`status-${platform.id}`} checked={status === st} disabled={busy} onChange={() => void update({ status: st }, `Marked as ${STATUS_LABEL[st].toLowerCase()}`)} />
                  <span className="su-choice-box" aria-hidden="true">
                    <span className="su-choice-dot" />
                  </span>
                  {STATUS_LABEL[st]}
                </label>
              ))}
            </div>
            {track?.updatedAt && <p className="ck-help">Last updated {formatDateTime(track.updatedAt)}</p>}
          </fieldset>

          {status === "rejected" && (
            <div className="flex flex-col gap-3 rounded-[var(--radius-md)] bg-ev-against-soft p-4">
              <Field label="The reason they gave" multiline maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Paste or summarize their reply." />
              <button type="button" className="su-btn su-btn-secondary su-btn-md self-start" onClick={() => void update({ note }, "Saved")} disabled={busy}>
                Save reason
              </button>
              <div className="flex flex-col gap-1">
                <p className="title m-0">What to strengthen before you try again</p>
                <ul className="body m-0 flex flex-col gap-1 pl-5">
                  {rejectionTips(kit, totals?.pct ?? null).map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
