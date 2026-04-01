# UAMS Deployment Guide (Dokploy)

This repository is prepared for 3 Dokploy services:

- `mongodb`
- `server`
- `client`

It includes production Dockerfiles for `server` and `client`, plus deployment-safe CORS configuration for your production domains.

## Domains from Requirements Document

- Production app: `https://uams.my`
- Admin route: `https://uams.my/admin`
- Agent route: `https://uams.my/agent`
- Public register route: `https://uams.my/register`
- Staging app: `https://staging.uams.my`
- API base target: `https://api.uams.my/v1`

## What Was Implemented

- `server/Dockerfile` added for production Node API container
- `client/Dockerfile` added as multi-stage Next.js build (standalone runtime)
- `server/.dockerignore` and `client/.dockerignore` added
- `client/.env.example` added
- CORS improved in backend:
  - supports exact origins and wildcard origins like `https://*.uams.my`
  - clearer blocked-origin errors
  - keeps credentials enabled
- API prefix support improved:
  - configurable by `API_PREFIX`
  - routes and health are available on `/api` and `/v1`
- Refresh cookie path made configurable with `REFRESH_COOKIE_PATH`
- Sub-agent identity uniqueness aligned with assumptions:
  - identity cannot be re-declared under another agency while active/non-removed

## Dokploy Service Setup

## 1) MongoDB Service

Use Dokploy MongoDB service and note the internal connection URL.

Example:

`mongodb://mongodb:27017/uams`

Use your actual service hostname/port from Dokploy networking.

## 2) Server Service

Source:

- Directory: `server`
- Dockerfile: `server/Dockerfile`
- Exposed port: `5001`

Required environment variables:

```env
NODE_ENV=production
PORT=5001
API_PREFIX=/v1
TRUST_PROXY=true

MONGO_URI=mongodb://mongodb:27017/uams

JWT_ACCESS_SECRET=change_this_to_a_long_random_secret
JWT_REFRESH_SECRET=change_this_to_a_long_random_secret
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
JWT_ISSUER=uams-api
JWT_AUDIENCE=uams-client

CLIENT_URL=https://uams.my
CORS_ORIGINS=https://uams.my,https://staging.uams.my,https://*.uams.my
COOKIE_SAME_SITE=lax
REFRESH_COOKIE_PATH=/
REFRESH_COOKIE_MAX_AGE_MS=604800000

R2_ACCOUNT_ID=
R2_ENDPOINT=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=
R2_PUBLIC_URL=

SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM_NAME=UAMS System
SMTP_FROM_EMAIL=
```

Notes:

- Keep `TRUST_PROXY=true` behind Dokploy reverse proxy.
- Use strong random JWT secrets.
- If you want strict allowlist without wildcard, list explicit origins only.
- For R2, set either `R2_ACCOUNT_ID` or `R2_ENDPOINT`.
- `R2_PUBLIC_URL` is optional. Leave it empty when bucket is private.

## 3) Client Service

Source:

- Directory: `client`
- Dockerfile: `client/Dockerfile`
- Exposed port: `3000`

Build args:

```env
NEXT_PUBLIC_API_URL=https://api.uams.my/v1
NEXT_PUBLIC_MAPBOX_TOKEN=
```

Runtime env:

```env
NODE_ENV=production
PORT=3000
HOSTNAME=0.0.0.0
NEXT_PUBLIC_API_URL=https://api.uams.my/v1
NEXT_PUBLIC_MAPBOX_TOKEN=
```

Important:

- `NEXT_PUBLIC_API_URL` must be present during image build for client bundles.
- Set the same value in runtime env for consistency.

## Routing / Reverse Proxy Recommendations

- Map client service to `uams.my`
- Map server service to `api.uams.my`
- Enforce HTTPS only
- Redirect HTTP to HTTPS
- Keep staging behind auth if required: `staging.uams.my`

## Quick Validation Checklist

- Open `https://uams.my` and verify login/register pages load
- Confirm browser requests go to `https://api.uams.my/v1/...`
- Verify login sets `refreshToken` cookie
- Verify refresh endpoint works after access token expiry
- Verify no browser CORS errors on auth and file upload endpoints
- Verify registration/upload endpoints accept files and return success

## Assumptions Status

Current backend behavior is aligned with key assumptions from the requirements:

- Sub-agent is linked to one main agent (`mainAgentId` immutable)
- Sub-agent declaration only allowed for active main agents
- Sub-agents cannot declare sub-agents (RBAC restricted)
- Applications submitted by sub-agents are attributed to their main agent
- Commission ownership is tied to main agent
- Identity duplication for sub-agents is blocked across non-removed records
