# Avyron demo domains — Cloudflare rollout

The central Worker's fallback registry lives in
`cloudflare/workers/api/src/sites.config.ts`. Check the zone's exact DNS
records, Workers routes and custom domains, Pages domains and open project
branches before allocating a name. External hosts and exact Worker routes
may serve a different project from the central fallback. A 404 alone does
not release a hostname with a provider verification record.

## DNS records

Create the records only after the Worker version containing the hostname
resolver has been deployed and the corresponding Worker routes are active.
This order prevents a demo hostname from accidentally exposing an origin.

### `avyron.ro`

| Type | Name | Target | Proxy | Reason |
| --- | --- | --- | --- | --- |
| Existing | `@` | existing Avyron production target | Proxied | Main canonical site; do not replace during this rollout. |
| Existing/Custom Domain | `www` | Worker custom domain | Proxied | Worker returns an exact 301 and preserves path/query. |
| Existing CNAME | `app` | exact Lovable target shown by Lovable | Proxied only if Lovable currently supports it | Keep the internal UI independent; Worker owns only `app.avyron.ro/api/*`. Never guess the Lovable target. |
| A | `exemplu1` | `192.0.2.1` | Proxied | Reserved documentation IP; the exact Worker route answers before an origin request. |
| A | `exemplu2` | `192.0.2.1` | Proxied | Same isolated resolver. |
| A | `exemplu3` | `192.0.2.1` | Proxied | Same isolated resolver. |

Do not add `*.avyron.ro`: it could capture `app.avyron.ro` or future mail/app
hostnames. Exact routes are intentional.

### `avyron.eu`

The zone inventory on 1 December 2026 used exact DNS records and a shared
Worker route. `demoN` and `exempluN` are independent allocations. Reusing the
same number for two projects requires distinct project IDs and asset roots.
An absent DNS wildcard is intentional. Create a record for the selected
hostname when onboarding a project, leaving unallocated names unpublished.

| Destination | Handling |
| --- | --- |
| Apex and www | The central resolver supports a permanent redirect to avyron.ro. Verify DNS and TLS separately for both names. |
| Central static demo or holding page | Use one exact proxied DNS record and the existing shared resolver. A new holding page requires no separate Worker, storage or cron. |
| Dedicated Worker or Pages project | Verify the exact route or custom domain, including any explicit exclusion from the shared Worker. |
| External host | Preserve the provider's target, verification and proxy requirements. Verify public HTTPS and the actual project title. |

Keep verification records with the service that owns them. Multiple TXT records
at one name may belong to separate projects. Name allocation is tracked in
the operator's private inventory to keep account usage and client assignments
out of the public repository.

## Worker routes and TLS

Production routes are declared in `wrangler.jsonc`:

- exact routes for `exemplu1`–`exemplu3.avyron.ro`;
- `avyron.eu/*` for the apex redirect;
- `*.avyron.eu/*` for `www` and all demo subdomains;
- the existing exact `app.avyron.ro/api/*` route remains unchanged.

Preview has no custom-domain routes and continues to use isolated preview
storage. Cloudflare Universal SSL on a full zone covers the apex and first-level
wildcard names used here. After DNS activation, confirm `Active` edge
certificates and test every hostname over HTTPS before enabling a demo.

## Activating one demo

1. Build the project into an isolated public prefix, for example
   `public/_demo-sites/salaforza/`.
2. In `sites.config.ts`, set that entry to `status: "active"` and
   `assetRoot: "/_demo-sites/salaforza"`.
3. Keep `indexing: false` until the owner explicitly approves indexing.
4. Run lint, unit tests, the production build and HTTP smoke tests.
5. Deploy the Worker version, then verify the hostname. No production secret is
   made available to the demo bundle; it can read only its own static prefix.

References: [Cloudflare wildcard DNS](https://developers.cloudflare.com/dns/manage-dns-records/reference/wildcard-dns-records/), [Worker routes](https://developers.cloudflare.com/workers/configuration/routing/routes/), [Universal SSL](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/).
