"use client";
/* eslint-disable @next/next/no-img-element -- Approved business logos use public HTTPS URLs without private storage tokens. */
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
  type ReactNode,
} from "react";
import type { HeroVehicleIdentity } from "../hero/showcases";
import { z } from "zod";
import { db, useApp } from "../components/context";
import { DocumentLink } from "../components/DocumentLink";
import { newSponsorToken } from "./domain";
import { recognitionFeaturesEnabled } from "../site/site-use";
import {
  recognitionSchema,
  recognitionContext,
  recognitionBuildPhotos,
  recognitionMatchesHero,
  type Recognition,
  type RecognitionEvent,
  type RecognitionSlotName,
} from "./recognition";
import "./sponsorship.css";
const Context = createContext<{
  cards: Recognition[];
  track: (card: Recognition, event: RecognitionEvent) => void;
}>({ cards: [], track: () => {} });
export function RecognitionProvider({
  page,
  series,
  mode,
  children,
}: {
  page: string;
  series: string;
  mode?: string;
  children: ReactNode;
}) {
  const { user, authReady } = useApp();
  const context = recognitionContext(page, series, mode),
    key = JSON.stringify(context);
  const [response, setResponse] = useState<{
    key: string;
    cards: Recognition[];
    token: string;
  } | null>(null);
  useEffect(() => {
    if (!recognitionFeaturesEnabled || !context) return;
    const controller = new AbortController(),
      timer = setTimeout(() => controller.abort(), 8000);
    let active = true;
    Promise.resolve(
      db
        .rpc("sponsor_recognition", { context: JSON.parse(key) })
        .abortSignal(controller.signal),
    )
      .then(
        ({ data, error }) => {
          const result = z.array(recognitionSchema).max(12).safeParse(data);
          if (active)
            setResponse({
              key,
              cards:
                !error && result.success
                  ? result.data.filter(
                      (c) => Date.parse(c.ends_at) > Date.now(),
                    )
                  : [],
              token: newSponsorToken(),
            });
        },
        () => {},
      )
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
    // The serialized context is the request identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (!response || response.key !== key || !response.cards.length) return;
    const remaining =
      Math.min(...response.cards.map((c) => Date.parse(c.ends_at))) -
      Date.now();
    const timer = setTimeout(
      () =>
        setResponse((current) =>
          current
            ? {
                ...current,
                cards: current.cards.filter(
                  (c) => Date.parse(c.ends_at) > Date.now(),
                ),
              }
            : current,
        ),
      Math.min(2_000_000_000, Math.max(1, remaining)),
    );
    return () => clearTimeout(timer);
  }, [response, key]);
  const sent = useRef(new Set<string>());
  const cards = useMemo(
    () => (response?.key === key ? response.cards : []),
    [response, key],
  );
  const track = useCallback(
    function track(card: Recognition, event: RecognitionEvent) {
      if (
        !response ||
        response.key !== key ||
        !authReady ||
        navigator.webdriver ||
        user?.app_metadata?.role === "admin"
      )
        return;
      const id = response.token + ":" + card.id + ":" + card.slot + ":" + event;
      if (sent.current.has(id)) return;
      sent.current.add(id);
      void Promise.resolve(
        db.rpc("record_recognition_event", {
          target_campaign: card.id,
          event_name: event,
          context: JSON.parse(key),
          event_token: response.token,
          placement_slot: card.slot,
        }),
      ).catch(() => {});
    },
    [response, key, authReady, user],
  );
  useEffect(() => {
    const visit = () => {
      if (document.visibilityState === "visible")
        for (const card of cards) {
          if (card.slot === "profile") track(card, "profile_view");
          if (card.slot === "featured") track(card, "build_view");
        }
    };
    visit();
    document.addEventListener("visibilitychange", visit);
    return () => document.removeEventListener("visibilitychange", visit);
  }, [cards, track]);
  const value = useMemo(() => ({ cards, track }), [cards, track]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useSponsorActivity() {
  const { cards, track } = useContext(Context);
  return useCallback(
    (event: RecognitionEvent) =>
      cards
        .filter((card) => card.slot === "profile" || card.slot === "featured")
        .forEach((card) => track(card, event)),
    [cards, track],
  );
}
export function useSponsorBuildPhotos(slug: string, source: string) {
  const { cards } = useContext(Context);
  return useMemo(
    () => recognitionBuildPhotos(cards, slug, source),
    [cards, slug, source],
  );
}
function BusinessRecognition({
  card,
  compact = false,
}: {
  card: Recognition;
  compact?: boolean;
}) {
  const { track } = useContext(Context),
    element = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!element.current || typeof IntersectionObserver === "undefined") return;
    let visible = false,
      timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      if (visible && document.visibilityState === "visible")
        timer = setTimeout(() => {
          track(card, "impression");
          if (card.slot === "profile") track(card, "profile_view");
          if (card.slot === "featured") track(card, "build_view");
        }, 1000);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries.some(
          (e) => e.isIntersecting && e.intersectionRatio >= 0.5,
        );
        schedule();
      },
      { threshold: [0, 0.5] },
    );
    observer.observe(element.current);
    document.addEventListener("visibilitychange", schedule);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [card, track]);
  const designation =
    card.designation === "founding" ? "Founding Sponsor" : "Sponsor";
  return (
    <aside
      ref={element}
      className={"business-recognition" + (compact ? " compact" : "")}
      aria-label={designation + ": " + card.name}
    >
      {card.logo_url && (
        <a
          className="sponsor-logo"
          href={card.website_url}
          rel="sponsored noopener noreferrer"
          target="_blank"
          onClick={() => track(card, "website_click")}
        >
          <img
            src={card.logo_url}
            alt={card.name}
            width={240}
            height={100}
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        </a>
      )}
      <div className="sponsor-recognition-copy">
        <span className="eyebrow">{designation}</span>
        <h2>{card.name}</h2>
        {!compact && <p>{card.body || card.public_description}</p>}
      </div>
      <div className="sponsor-recognition-links">
        {card.business_slug && (
          <DocumentLink
            series="e34"
            href={"/community/specialists/" + card.business_slug}
            onClick={() => track(card, "click")}
          >
            Business profile ↗
          </DocumentLink>
        )}
        <a
          href={card.website_url}
          rel="sponsored noopener noreferrer"
          target="_blank"
          onClick={() => track(card, "website_click")}
        >
          Visit website ↗
        </a>
        {!compact && card.public_links.appointment && (
          <a
            href={card.public_links.appointment}
            target="_blank"
            rel="sponsored noopener noreferrer"
            onClick={() => track(card, "appointment_click")}
          >
            Book a visit ↗
          </a>
        )}
        {!compact && card.public_links.phone && (
          <a
            href={"tel:" + card.public_links.phone.replace(/[^+0-9]/g, "")}
            onClick={() => track(card, "phone_click")}
          >
            {card.public_links.phone}
          </a>
        )}
        {card.slot === "profile" && (
          <>
            {(["facebook", "instagram", "builds"] as const).map(
              (name) =>
                card.public_links[name] && (
                  <a
                    key={name}
                    href={card.public_links[name]}
                    target="_blank"
                    rel="sponsored noopener noreferrer"
                    onClick={() => track(card, "website_click")}
                  >
                    {name === "builds"
                      ? "Customer builds"
                      : name[0].toUpperCase() + name.slice(1)}{" "}
                    ↗
                  </a>
                ),
            )}
            {card.public_links.featured?.map((slug) => (
              <DocumentLink
                key={slug}
                href={"/community/cars/demo/" + slug}
                onClick={() => track(card, "click")}
              >
                {slug === "custom-e92-335i"
                  ? "Explore the E92 335i"
                  : "Explore the 2002 Turbo"}{" "}
                ↗
              </DocumentLink>
            ))}
          </>
        )}
      </div>
    </aside>
  );
}
export function RecognitionSlot({
  slot,
  heroVehicle,
}: {
  slot: RecognitionSlotName;
  heroVehicle?: HeroVehicleIdentity | null;
}) {
  const { cards } = useContext(Context),
    selected = cards.filter(
      (c) =>
        c.slot === slot &&
        (heroVehicle === undefined || recognitionMatchesHero(c, heroVehicle)),
    );
  if (!selected.length) return null;
  return (
    <section
      className={
        "sponsor-recognition-region" +
        (slot === "footer" ? " sponsor-footer" : "")
      }
      aria-label={slot === "footer" ? "Our sponsors" : "Sponsors"}
    >
      {slot === "footer" && (
        <div className="sponsor-footer-heading">
          <h2>Our sponsors</h2>
          <DocumentLink series="e34" href="/sponsors">
            Become a sponsor ↗
          </DocumentLink>
        </div>
      )}
      <div
        className={
          slot === "footer" ? "sponsor-logo-grid" : "sponsor-context-grid"
        }
      >
        {selected.map((card) => (
          <BusinessRecognition
            key={card.id}
            card={card}
            compact={slot === "footer"}
          />
        ))}
      </div>
    </section>
  );
}
