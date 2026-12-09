"use client";
import { useState, useEffect } from "react";
import { db } from "../components/context";
import backend from "../lib/backend";
import { newSponsorToken } from "./domain";
export function SponsorBilling({ sponsorId }: { sponsorId: string }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [status, setStatus] = useState(""),
    [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.resolve(
      db
        .rpc("sponsor_billing_details", { target_sponsor: sponsorId })
        .abortSignal(AbortSignal.timeout(8000)),
    ).then(
      ({ data, error }) => {
        if (!active) return;
        if (error)
          setError("Billing status could not load. Try refreshing it.");
        else setStatus(data?.status || "not_started");
      },
      () => {
        if (active)
          setError("Billing status could not load. Try refreshing it.");
      },
    );
    return () => {
      active = false;
    };
  }, [sponsorId, revision]);
  async function open(action: "checkout" | "portal") {
    setBusy(true);
    setError("");
    try {
      const { data } = await db.auth.getSession();
      if (!data.session) throw Error("Sign in again to open billing.");
      const response = await fetch(
        backend.url + "/functions/v1/sponsor-billing/" + action,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: backend.publishableKey,
            Authorization: "Bearer " + data.session.access_token,
          },
          body: JSON.stringify({
            sponsor_id: sponsorId,
            request_id: newSponsorToken(),
          }),
          signal: AbortSignal.timeout(30000),
        },
      );
      const body = (await response.json()) as { error?: string; url?: string };
      if (!response.ok) throw Error(body.error || "Billing could not open.");
      const destination = new URL(body.url || "");
      if (
        destination.protocol !== "https:" ||
        !["checkout.stripe.com", "billing.stripe.com"].includes(
          destination.hostname,
        )
      )
        throw Error("Billing returned an invalid destination.");
      window.location.assign(destination.href);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="sponsor-panel">
      <h3>Test billing</h3>
      <p>
        This checkout uses Stripe’s sandbox. It does not accept real payments or
        publish your placement.
      </p>
      <p>
        Sandbox status:{" "}
        <strong>{status ? status.replaceAll("_", " ") : "Loading…"}</strong>.{" "}
        <button className="text-link" onClick={() => setRevision((v) => v + 1)}>
          Refresh status
        </button>
      </p>
      <div className="form-actions">
        <button
          className="button outline"
          disabled={busy}
          onClick={() => void open("checkout")}
        >
          Open test checkout
        </button>
        <button
          className="button outline"
          disabled={busy}
          onClick={() => void open("portal")}
        >
          Open test billing settings
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
