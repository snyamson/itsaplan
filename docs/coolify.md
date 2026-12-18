# Deploy on Coolify

[Coolify](https://coolify.io) runs the stack from the Docker images published to GHCR on each
release and generates the secrets itself. Nothing is built on your server, so the setup is a
pasted compose file and two domains.

## 1. Create the service

**New Resource → Docker Compose Empty**, then pick the server to deploy on.

Paste the whole of one file into **Docker Compose file** and press **Save**:

| Edition             | File                                                                       |
| ------------------- | -------------------------------------------------------------------------- |
| Pro (recommended)   | [`docker-compose.coolify-pro.yml`](../docker-compose.coolify-pro.yml)       |
| Community           | [`docker-compose.coolify-images.yml`](../docker-compose.coolify-images.yml) |

Without a license key the Pro images run as Community does. To unlock the Pro features later,
enter the key in god mode, under **License**. The stack stays the same, with no move to
another compose file.

## 2. Set the domains

The stack serves two origins: the api and the web app. Coolify generates a domain for each on
the first deploy. To use your own, edit the domain of the `api` and the `web` service:

| Service | Example                    |
| ------- | -------------------------- |
| api     | `https://api.example.com`  |
| web     | `https://plan.example.com` |

Coolify turns those into `SERVICE_URL_API` and `SERVICE_URL_WEB`, which the compose file
reads as the api's `API_URL` / `APP_URL` and as the api origin web hands to the browser.
Changing a domain later takes a redeploy, which is how Coolify applies an environment change.

## 3. Deploy

Press **Deploy**. Postgres, RustFS, api, worker, bot, and web come up together; the
one-shot `migrate` service applies the migrations first, and api, worker and bot start once
it exits. The first account registered becomes the instance admin.

Secrets (database password, auth secret, encryption key, worker token, object store credentials)
are generated on the first deploy and stay stable across later ones — nothing to fill in by
hand. Optional variables from `.env.example` — legal document URLs, telemetry opt-out,
worker tuning — go in **Environment Variables**.

## Custom agent tools

On the Team or Pro plan, the `tools` service of the Pro stack runs agent tools written with
[`@itsaplan/tools`](https://www.npmjs.com/package/@itsaplan/tools). It holds none of the api's
secrets. Coolify generates the token the api and the service share. The service shares the
stack's network, so an integration reaches the database and the object store, though without
their passwords.

1. In god mode, open **Custom AI tools** and add the integrations in one of two ways:
   - Click **Upload**, pick a zip of their sources, then click **Turn on** for each.
   - Put their builds in the `custom-tools` volume of the `tools` service, then click
     **Reload**. To keep them in a folder of the server, add a Directory Mount on `/tools` under
     the service's **Storages**.
2. Each integration is listed as Offered.

The runner installs the packages of uploaded sources from the npm registry, so the `tools`
service needs to reach it.

The tools folder, the limits and the troubleshooting are in
[Custom agent tools](https://itsaplan.dev/deploy/custom-tools).

## External S3 storage

The service stores attachments in the bundled RustFS unless `S3_EXTERNAL_ENDPOINT` is set. To
use an external S3-compatible store, set these in **Environment Variables**, then press
**Redeploy**:

- `S3_EXTERNAL_ENDPOINT`: URL of the store
- `S3_BUCKET`: name of a bucket created in the store
- `SERVICE_USER_MINIO` and `SERVICE_PASSWORD_MINIO`: the access key of the store

The region, the path style and the limitations are in
[External S3 storage](self-hosting.md#external-s3-storage).

## Upgrade

Press **Redeploy**. Coolify pulls the newest images, and the `migrate` service backs up the
database into the `db-backups` volume and applies the new migrations before the apps start.

## Build from source

Use this to run a branch instead of a release. The server builds the images itself, which
takes longer and needs more memory than pulling them.

1. **New Resource → Public Repository**, then pick the server. Enter
   `https://github.com/croffasia/itsaplan.git` and press **Check repository**.
2. Set **Build Pack** to `Docker Compose`, **Base Directory** to `/`, and **Docker Compose
   Location** to `/docker-compose.coolify.yml`, then press **Continue**.
3. In **Configuration → Git Source**, set **Branch**, leave **Commit SHA** as `HEAD`, and press
   **Save**:

   | Branch    | What you get                                                                                       |
   | --------- | -------------------------------------------------------------------------------------------------- |
   | `release` | released versions only. A mirror branch the release workflow moves to each published release.     |
   | `main`    | the latest features, the moment they merge. Expect breaking changes between releases.              |

4. Set the domains in **Configuration → General**. Here each field needs the container port
   after the host: **Domains for api** `https://api.example.com:3000`, **Domains for web**
   `https://plan.example.com:3001`. Then press **Deploy**.

To keep a Public Repository resource and pull the published images instead of building, set
**Custom build command** in **Configuration → General** to `docker compose pull` and redeploy.

## 6. Backups

The three Coolify compose files carry a `backup` service. Each night it dumps the database
and packs the RustFS attachments volume into two dated files in the `nightly-backups`
volume, and removes files older than 14 days. The first backup runs when the service
starts. Nothing has to be set.

| Variable           | Value                                         |
| ------------------ | --------------------------------------------- |
| `BACKUP_HOUR_UTC`  | Hour of the nightly backup, 0–23. Default `3` |
| `BACKUP_KEEP_DAYS` | Days a backup is kept. Default `14`           |

The files stay on the same server, so they do not survive its loss: copy one elsewhere now
and then, and keep the two `SERVICE_PASSWORD_64_*` values outside the server too, since
saved credentials cannot be read without them.

The attachments volume is copied while RustFS is running. Each object is its own file, so a
nightly copy is consistent per file, but an upload in progress at that moment can be missing
or partial in that night's copy.

The `backup` container turns unhealthy when no backup has succeeded for two days, so
Coolify shows a failing backup. Restoring is described in
[self-hosting.md](self-hosting.md#restoring-from-a-nightly-backup).

## 7. Deploy checks

Before the stack starts, Coolify refuses to deploy while a required variable is empty and
prints which one.

After a deploy, `scripts/smoke-test.sh <web-url> <api-url>` requests the sign-in page, the api
root and the auth endpoint from outside and exits non-zero when one of them does not answer.
It retries for a few minutes, so it can run right after a redeploy. The **Desk smoke test**
workflow runs it every 30 minutes and after every automatic redeploy (section 8). Set the
repository variables `DESK_WEB_URL` and `DESK_API_URL` to the public URLs; without them the
workflow is skipped.

## 8. Automatic upstream releases and redeploys

Three workflows move an upstream release to the running planner without a manual step:

1. **Upstream sync** runs daily at 05:17 UTC and can be started by hand. It opens a pull
   request, `chore: merge upstream vX.Y.Z`, with the newest stable release of the upstream
   project. A minor or patch release merges itself once the required checks pass. A major
   release waits for a review. A conflict outside the tooling files stops the sync and opens an
   issue that names the files.
2. **Desk images** starts when the merge lands on `main`. It publishes the four images as
   `ghcr.io/snyamson/snyamson-desk-{api,web,worker,bot}`, tagged with the commit SHA and
   `latest`.
3. When the images are published, the same workflow redeploys the application through the
   Coolify API, waits for the deployment to end, and runs the smoke test. A failed deployment
   or a failed smoke test fails the run.

Set up once:

| Where                                              | Name                | Value                                                                                                                                    |
| -------------------------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub secret                                      | `UPSTREAM_SYNC_TOKEN` | A fine-grained token of the repository owner for this repository, with read and write on Contents, Pull requests, Workflows and Issues. |
| GitHub secret                                      | `COOLIFY_TOKEN`     | A Coolify API token with the deploy permission (Keys & Tokens, API tokens). API access must be on under Settings, Advanced.             |
| GitHub variable                                    | `COOLIFY_URL`       | The address of Coolify, without a trailing slash                                                                                         |
| GitHub variable                                    | `COOLIFY_APP_UUID`  | The id in the application's address in Coolify (`.../application/<uuid>`)                                                                |

The upstream sync needs its own token because a pull request opened with the workflow token
starts no checks, and the merge it makes would not start the image build.

Turn **Auto Deploy** off in the application's Advanced settings in Coolify. With it on, Coolify
deploys on every push to `main`, before the new images exist, and the stack restarts on the
old ones.

A redeploy fetches the images again because the compose file sets `pull_policy: always`. To
stay on one build, set `VERSION` in Coolify to a commit SHA tag.

To run the same stack outside Coolify, see [self-hosting.md](self-hosting.md) or
[railway.md](railway.md).
