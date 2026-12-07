"use client";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { db } from "../components/context";
import { DocumentLink } from "../components/DocumentLink";
import { useCommercialConsent } from "../components/Commercial";
import {
  sponsorCardSchema,
  sponsorshipReferencePath,
  newSponsorToken,
  type SponsorCardData,
  type SponsorContext,
} from "./domain";
import "./sponsorship.css";
import { commercialFeaturesEnabled } from "../site/site-use";
function Placement({
  ad,
  context,
}: {
  ad: SponsorCardData;
  context: SponsorContext;
}) {
  const element = useRef<HTMLElement>(null),
    [token] = useState(newSponsorToken);
  const consent = useCommercialConsent();
  const contextKey = JSON.stringify(context);
  useEffect(() => {
    if (!sponsorshipReferencePath(window.location.pathname)) return;
    if (!consent || !element.current) return;
    const snapshot = JSON.parse(contextKey) as SponsorContext;
    let timer: ReturnType<typeof setTimeout> | undefined,
      counted = false;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible =
          entries.some((e) => e.intersectionRatio >= 0.5) &&
          document.visibilityState === "visible";
        clearTimeout(timer);
        if (visible && !counted)
          timer = setTimeout(() => {
            if (document.visibilityState !== "visible") return;
            counted = true;
            observer.disconnect();
            db.rpc("record_sponsorship_event", {
              target_campaign: ad.id,
              event_name: "impression",
              context: snapshot,
              event_token: token,
            }).then(() => {});
          }, 1000);
      },
      { threshold: [0, 0.5, 1] },
    );
    const visibility = () => {
      if (document.visibilityState !== "visible") clearTimeout(timer);
      else if (!counted && element.current) {
        observer.unobserve(element.current);
        observer.observe(element.current);
      }
    };
    document.addEventListener("visibilitychange", visibility);
    observer.observe(element.current);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [consent, ad.id, contextKey, token]);
  return (
    <aside
      ref={element}
      className="reference-sponsor"
      aria-label={"Advertisement from " + ad.sponsor}
    >
      <div>
        <p className="eyebrow">ADVERTISEMENT · {ad.sponsor}</p>
        <h3>{ad.title}</h3>
        <p>{ad.body}</p>
      </div>
      <div className="reference-sponsor-actions">
        <a
          className="button outline"
          href={ad.destination_url}
          target="_blank"
          rel="sponsored nofollow noopener noreferrer"
          referrerPolicy="no-referrer"
          onClick={() => {
            if (consent)
              db.rpc("record_sponsorship_event", {
                target_campaign: ad.id,
                event_name: "click",
                context,
                event_token: token,
              }).then(() => {});
          }}
        >
          Visit {ad.sponsor}
        </a>
        {ad.business_slug && (
          <DocumentLink
            series="e34"
            href={"/community/specialists/" + ad.business_slug}
          >
            Business profile
          </DocumentLink>
        )}
        <DocumentLink series="e34" href="/sponsors">
          About sponsorship
        </DocumentLink>
      </div>
    </aside>
  );
}
export function SponsorPlacements({ context }: { context: SponsorContext }) {
  const eligible =
    commercialFeaturesEnabled &&
    typeof window !== "undefined" &&
    sponsorshipReferencePath(window.location.pathname);
  const key = JSON.stringify(context),
    [result, setResult] = useState<{
      key: string;
      ad: SponsorCardData | null;
    } | null>(null);
  useEffect(() => {
    if (!eligible) return;
    let live = true;
    const controller = new AbortController(),
      timer = setTimeout(() => controller.abort(), 8000);
    let expiry: ReturnType<typeof setTimeout> | undefined;
    Promise.resolve(
      db
        .rpc("public_sponsorships", { context: JSON.parse(key) })
        .abortSignal(controller.signal),
    )
      .then(({ data, error }) => {
        const parsed = z.array(sponsorCardSchema).max(1).safeParse(data);
        if (live) {
          const candidate =
            !error && parsed.success ? parsed.data[0] || null : null;
          const ad =
            candidate && Date.parse(candidate.ends_at) > Date.now()
              ? candidate
              : null;
          setResult({ key, ad });
          if (ad) {
            const expire = () => {
              const remaining = Date.parse(ad.ends_at) - Date.now();
              if (remaining <= 0) setResult({ key, ad: null });
              else
                expiry = setTimeout(expire, Math.min(2_000_000_000, remaining));
            };
            expire();
          }
        }
      })
      .catch(() => {
        if (live) setResult({ key, ad: null });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      controller.abort();
      clearTimeout(timer);
      clearTimeout(expiry);
    };
  }, [key, eligible]);
  const ad = result?.key === key ? result.ad : null;
  if (!ad || !eligible) return null;
  return <Placement key={ad.id + ":" + key} ad={ad} context={context} />;
}
