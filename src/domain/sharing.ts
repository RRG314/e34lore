import { publicShareUrl } from "./identity";
export const shareChannels = {
  facebook: "Facebook",
  reddit: "Reddit",
  x: "X",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  email: "Email",
  copy: "Copied link",
  native: "Device sharing",
} as const;
export type ShareChannel = keyof typeof shareChannels;
export const shareCampaign = "e34lore-share";
/** Fixed channel tags, never a member, recipient or individual referral token. */
export function sharedPublicUrl(
  href: string,
  channel: ShareChannel,
  previewOrigin?: string,
) {
  const canonical = publicShareUrl(href, previewOrigin);
  if (!canonical) return null;
  const url = new URL(canonical);
  url.searchParams.set("utm_source", channel);
  url.searchParams.set("utm_medium", "share");
  url.searchParams.set("utm_campaign", shareCampaign);
  return url.href;
}
export function sharingDestination(
  channel: ShareChannel,
  url: string,
  title: string,
  description = "",
) {
  const text = title.slice(0, 240),
    message = [text, description.slice(0, 300), url].filter(Boolean).join("\n");
  switch (channel) {
    case "facebook":
      return (
        "https://www.facebook.com/sharer/sharer.php?" +
        new URLSearchParams({ u: url })
      );
    case "reddit":
      return (
        "https://www.reddit.com/submit?" +
        new URLSearchParams({ url, title: text })
      );
    case "x":
      return "https://x.com/intent/tweet?" + new URLSearchParams({ url, text });
    case "whatsapp":
      return "https://wa.me/?" + new URLSearchParams({ text: message });
    case "telegram":
      return "https://t.me/share/url?" + new URLSearchParams({ url, text });
    case "email":
      return (
        "mailto:?subject=" +
        encodeURIComponent(text) +
        "&body=" +
        encodeURIComponent(message)
      );
    default:
      return null;
  }
}
export function sharedArrival(href: string): ShareChannel | null {
  try {
    const url = new URL(href);
    if (
      !publicShareUrl(href) ||
      url.searchParams.getAll("utm_campaign").length !== 1 ||
      url.searchParams.get("utm_campaign") !== shareCampaign ||
      url.searchParams.getAll("utm_medium").length !== 1 ||
      url.searchParams.get("utm_medium") !== "share" ||
      url.searchParams.getAll("utm_source").length !== 1
    )
      return null;
    const source = url.searchParams.get("utm_source") || "";
    return Object.hasOwn(shareChannels, source)
      ? (source as ShareChannel)
      : null;
  } catch {
    return null;
  }
}
export const shareActivityLabels: Readonly<Record<string, string>> = {
  share_open: "Opened sharing options",
  share_copy: "Copied a public link",
  share_native_start: "Opened device sharing",
  share_native_handoff: "Handed a link to device sharing",
  share_native_cancel: "Cancelled device sharing",
  share_error: "Sharing or clipboard unavailable",
  ...Object.fromEntries(
    Object.entries(shareChannels).flatMap(([key, label]) => [
      ...(key === "copy" || key === "native"
        ? []
        : [["share_" + key, "Opened " + label + " sharing"]]),
      ["share_arrival_" + key, "Arrived through " + label],
    ]),
  ),
};
export function sharingBreakdown(
  rows: readonly { action: string; events: number }[],
) {
  return Object.entries(shareChannels).map(([channel, label]) => ({
    channel: label,
    actions: rows
      .filter(
        (row) =>
          row.action ===
          (channel === "copy"
            ? "share_copy"
            : channel === "native"
              ? "share_native_handoff"
              : "share_" + channel),
      )
      .reduce((sum, row) => sum + row.events, 0),
    arrivals: rows
      .filter((row) => row.action === "share_arrival_" + channel)
      .reduce((sum, row) => sum + row.events, 0),
  }));
}
