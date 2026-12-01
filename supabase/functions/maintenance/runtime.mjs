const encode = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
/** Provision once inside the server runtime; no key pair is returned to a member. */
export async function maintenanceCredentials(admin, endpoint) {
  const read = async (candidate) => {
    const result = await admin
      .rpc("maintenance_service_runtime", { candidate })
      .abortSignal(AbortSignal.timeout(10000));
    if (result.error) throw Error("Maintenance credentials are unavailable.");
    return result.data;
  };
  const stored = await read({ endpoint });
  if (stored.publicKey && stored.privateKey) return stored;
  if (stored.publicKey || stored.privateKey)
    throw Error("The existing push key pair is incomplete.");
  const pair = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const publicBytes = new Uint8Array(
    await crypto.subtle.exportKey("raw", pair.publicKey),
  );
  const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  return read({
    endpoint,
    publicKey: encode(publicBytes),
    privateKey: privateJwk.d,
  });
}
