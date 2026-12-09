# Sharing public references

Use **Share** on a reference page, selected component, repair guide or public community contribution. Copy link preserves the selected public reference and repair location. Private vehicle IDs, saved scans, account details and authentication parameters are removed. Unpublished and hidden contributions have no sharing controls.

The sharing panel opens Facebook, Reddit, X, WhatsApp, Telegram or email. **More apps on this device** uses the browser’s native share sheet when available. Nothing is posted automatically. If clipboard access is unavailable, a selectable link is provided. Private vehicle reports retain their separate, revocable sharing controls.

## Analytics

Sharing actions and arrivals use the existing anonymous daily activity counts. Links carry a fixed channel, `utm_medium=share` and `utm_campaign=e34lore-share`; they contain no individual referral ID. The owner dashboard’s **Public sharing** table distinguishes sharing actions from tagged page openings. Neither count proves a message was sent, a post was published or a new person visited. Private report links are excluded. Existing collection limits and 90-day retention apply.

Public pages provide canonical, Open Graph and social-card metadata. Model images follow the chassis. Public community previews read only published, visible records without a member session; private photographs are excluded.

## Implementation

[ShareControls](../src/components/ShareControls.tsx) uses the [public URL boundary](../src/domain/identity.ts) and [channel helpers](../src/domain/sharing.ts). [Activity collection](../src/analytics/activity.ts) sends fixed categories to the existing aggregate RPC. The [privacy policy](../src/site/policies.ts) describes these counts.

Platform references: [Web Share](https://www.w3.org/TR/web-share/), [Clipboard](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/writeText), [Facebook sharing](https://developers.facebook.com/documentation/plugins/share-button), [X web intents](https://docs.x.com/x-for-websites/web-intents/overview), [WhatsApp click to chat](https://faq.whatsapp.com/5913398998672934/), [Telegram sharing](https://core.telegram.org/widgets/share), [Open Graph](https://ogp.me/) and [campaign tags](https://support.google.com/analytics/answer/10917952).
