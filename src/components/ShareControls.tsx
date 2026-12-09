"use client";
import {useSponsorActivity} from "../sponsorship/SponsorRecognition";
import { useEffect, useId, useRef, useState } from "react";
import { Copy, Share2, Check, ExternalLink } from "lucide-react";
import { publicShareUrl } from "../domain/identity";
import {
  shareChannels,
  sharedPublicUrl,
  sharingDestination,
  type ShareChannel,
} from "../domain/sharing";
import { countPublicActivity } from "../analytics/activity";
type Props = {
  title: string;
  href?: string;
  description?: string;
  copyLabel?: string;
  contentType?:
    | "page"
    | "component"
    | "guide"
    | "discussion"
    | "garage"
    | "build";
};
export function ShareControls(props: Props) {
  return (
    <Controls key={JSON.stringify([props.title, props.href])} {...props} />
  );
}
function Controls({
  title,
  href,
  description = "",
  copyLabel,
  contentType = "page",
}: Props) {
  const sponsorActivity=useSponsorActivity();
  const [destination, setDestination] = useState<string | null>(null),
    [open, setOpen] = useState(false),
    [native, setNative] = useState(false);
  const [copied, setCopied] = useState(false),
    [manual, setManual] = useState(false),
    [message, setMessage] = useState("");
  const root = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    panelId = useId();
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Browser-only capabilities and document identity after hydration.
    setDestination(href || location.href);
    setNative(typeof navigator.share === "function");
  }, [href]);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 3000);
    return () => clearTimeout(timer);
  }, [copied]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target))
        setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  const link = (channel: ShareChannel) =>
    sharedPublicUrl(
      href || location.href,
      channel,
    );
  async function copy() {
    const url = link("copy");
    if (!url) return;
    setDestination(url);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setMessage("Link copied.");
      countPublicActivity("share_copy");sponsorActivity('share');
    } catch {
      setManual(true);
      setOpen(true);
      setMessage("Select and copy the link below.");
      countPublicActivity("share_error");
    }
  }
  async function deviceShare() {
    const url = link("native");
    if (!url) return;
    countPublicActivity("share_native_start");
    try {
      await navigator.share({ title, text: description || undefined, url });
      setOpen(false);
      setMessage("Opened on your device.");
      countPublicActivity("share_native_handoff");sponsorActivity('share');
    } catch (error) {
      if ((error as Error).name === "AbortError") {
        setMessage("Sharing cancelled.");
        countPublicActivity("share_native_cancel");
      } else {
        setManual(true);
        setMessage("Choose an option or copy the link.");
        countPublicActivity("share_error");
      }
    }
  }
  if (!destination || !publicShareUrl(destination)) return null;
  return (
    <div
      ref={root}
      className="share-controls"
      aria-label="Share public content"
      data-content-type={contentType}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <div className="share-actions">
        {!copyLabel && (
          <button
            ref={trigger}
            type="button"
            className="button outline compact"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => {
              setDestination(href || location.href);
              setOpen(!open);
              if (!open) countPublicActivity("share_open");
            }}
          >
            <Share2 size={15} />
            Share
          </button>
        )}
        <button type="button" className="button outline compact" onClick={copy}>
          {copied ? <Check size={15} /> : <Copy size={15} />}{" "}
          {copied ? "Copied" : copyLabel || "Copy link"}
        </button>
      </div>
      {open && (
        <div
          id={panelId}
          className="share-link-panel"
          role="group"
          aria-label="Sharing options"
        >
          <p className="share-panel-title">Share this reference</p>
          {native && (
            <button
              type="button"
              className="button outline compact"
              onClick={deviceShare}
            >
              <Share2 size={16} />
              More apps on this device
            </button>
          )}
          <div className="share-platforms">
            {(
              [
                "facebook",
                "reddit",
                "x",
                "whatsapp",
                "telegram",
                "email",
              ] as const
            ).map((channel) => {
              const url = link(channel);
              if (!url) return null;
              return (
                <a
                  key={channel}
                  href={sharingDestination(channel, url, title, description)!}
                  target={channel === "email" ? undefined : "_blank"}
                  rel="noopener noreferrer"
                  referrerPolicy="no-referrer"
                  onClick={() => {
                    countPublicActivity("share_" + channel);sponsorActivity('share');
                    setOpen(false);
                  }}
                >
                  {shareChannels[channel]}
                  <ExternalLink size={13} aria-hidden="true" />
                </a>
              );
            })}
          </div>
          {manual && (
            <label>
              Public link
              <input
                readOnly
                value={link("copy") || ""}
                onFocus={(event) => event.currentTarget.select()}
              />
            </label>
          )}
          <button
            type="button"
            className="text-link"
            onClick={() => {
              setOpen(false);
              trigger.current?.focus();
            }}
          >
            Close sharing options
          </button>
        </div>
      )}
      <span role="status" className="small muted">
        {message}
      </span>
    </div>
  );
}
