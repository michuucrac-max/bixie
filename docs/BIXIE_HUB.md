# Bixie Hub

Bixie Hub is the central entry page for the separate Bixie services.

## Public address

`https://bixiehub.go.altare.global`

The Bixie Node.js runtime checks out `michuucrac-max/bixiehub` from the `main` branch during startup and serves its `public/` directory on the Hub hostname. The default checkout location is `/tmp/bixie-hub`.

## Altare configuration

Add `bixiehub.go.altare.global` as an additional public domain on the **existing Bixie Node.js service**. Do not create a separate process or expose an internal port for Hub; the main Bixie HTTP server routes requests by the public Host header.

Optional settings:

- `BIXIE_HUB_PUBLIC_HOST=bixiehub.go.altare.global`
- `BIXIE_HUB_HOME=/tmp/bixie-hub`

The defaults already match the public hostname and the standard temporary checkout directory. After adding the domain, restart the existing Bixie service so it pulls and serves the Hub repository.

## Service boundaries

Hub is only a static entry point. It does not sign users in, proxy Discord API requests, or store settings. Bixie Discord, Matator and Bridge retain their own authentication, permissions, APIs, data and command systems.

Do not expose Matator's `127.0.0.1:10001` or Bridge's `127.0.0.1:10002` ports publicly; their existing host routing remains independent.
