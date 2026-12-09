"use client";
import {commercialFeaturesEnabled} from "../site/site-use";
import {RecognitionSlot} from "./SponsorRecognition";
import { useEffect, useState } from "react";
import { z } from "zod";
import { db } from "../components/context";
import { DocumentLink } from "../components/DocumentLink";
import { PageIntro } from "../components/common";
import { publicHttpsUrl } from "../domain/affiliates";
import "./sponsorship.css";
const directorySchema = z
  .array(
    z.object({
      id: z.string().uuid(),
      name: z.string(),
      website_url: z.string().refine(publicHttpsUrl),
      public_description: z.string(),
      business_slug: z.string(),
    }),
  )
  .max(100);
export function SponsorshipPage() {
  const [directory, setDirectory] = useState<z.infer<typeof directorySchema>>(
      [],
    ),
    [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    if(!commercialFeaturesEnabled)return;
    let live = true;
    const controller = new AbortController(),
      timer = setTimeout(() => controller.abort(), 8000);
    Promise.resolve(
      db
        .rpc("public_sponsorships", { context: {} })
        .abortSignal(controller.signal),
    )
      .then(({ data, error }) => {
        const result = directorySchema.safeParse(data);
        if (live) {
          setDirectory(!error && result.success ? result.data : []);
          setUnavailable(!!error || !result.success);
        }
      })
      .catch(() => {
        if (live) setUnavailable(true);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      live = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, []);
  return (
    <div className="page sponsorship-page">
      <PageIntro
        eyebrow="BUSINESS & SPONSORSHIP"
        title="Sponsors & automotive partners"
        description="Support independent BMW reference tools, repair information and owner records."
      >
        <DocumentLink
          series="e34"
          className="button primary"
          href="/sponsors/account?apply=1"
        >
          Request sponsorship
        </DocumentLink>
        <DocumentLink
          series="e34"
          className="button outline"
          href="/sponsors/account"
        >
          Manage your sponsorship
        </DocumentLink>
      </PageIntro>
      <RecognitionSlot slot="directory"/>
      <div className="sponsor-benefits">
        <article>
          <h2>Relevant placements</h2>
          <p>
            Choose the chassis, vehicle systems, catalog parts or repair topics
            your business supports. Approved campaigns appear beside matching
            references.
          </p>
        </article>
        <article>
          <h2>A clear business connection</h2>
          <p>
            Each placement names your business and links to your website.
            Shops listed in the specialist directory can also link to their
            business profile.
          </p>
        </article>
        <article>
          <h2>Campaign reporting</h2>
          <p>
            Review campaign dates, recorded impressions, outbound clicks and
            payment receipts in your account. Download a report for your
            records.
          </p>
        </article>
      </div>
      <section className="sponsor-panel">
        <h2>How it works</h2>
        <ol>
          <li>
            Tell us about your business, the BMWs you work with and what you
            would like to promote.
          </li>
          <li>
            We review the request and agree on placement, dates, creative and
            price.
          </li>
          <li>
            You review the campaign before it is approved for publication.
          </li>
          <li>
            Follow its activity and recorded payments from your sponsorship
            account.
          </li>
        </ol>
        <p>
          Submitting a request does not reserve a placement or create a charge.
          Pricing and availability are agreed before a campaign starts.
        </p>
      </section>
      <section className="sponsor-panel">
        <h2>What we accept</h2>
        <p>
          BMW specialists, parts suppliers, tool makers, restoration services
          and other businesses relevant to the work covered here. Advertisements
          need accurate claims, a working business website and permission for
          any supplied text or images.
        </p>
        <p>
          Paid advertisements are labelled Advertisement. Sponsor recognition is labelled Sponsor or Founding Sponsor. Technical sources, fitment
          results, repair instructions and customer reviews remain independent.
          Sponsor reports contain campaign totals, not members’ cars, photos,
          VINs or contact details.
        </p>
        <DocumentLink series="e34" href="/partnerships">
          Read the advertising and retailer-link policy
        </DocumentLink>
      </section>
      {!!directory.length && (
        <section>
          <h2>Current sponsors</h2>
          <div className="sponsor-public-list">
            {directory.map((s) => (
              <article className="sponsor-panel" key={s.id}>
                <h3>{s.name}</h3>
                {s.public_description && <p>{s.public_description}</p>}
                <a
                  href={s.website_url}
                  target="_blank"
                  rel="sponsored nofollow noopener noreferrer"
                  referrerPolicy="no-referrer"
                >
                  Visit {s.name}
                </a>
                {s.business_slug && (
                  <p>
                    <DocumentLink
                      series="e34"
                      href={"/community/specialists/" + s.business_slug}
                    >
                      Business profile
                    </DocumentLink>
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
      {unavailable && (
        <p role="status">
          The current sponsor list is unavailable. You can still open your
          account or contact us.
        </p>
      )}
      <p>
        <DocumentLink series="e34" href="/support">
          Contact E34 Lore
        </DocumentLink>
      </p>
    </div>
  );
}
