# Staging containers

Status: proposed deployment packaging for [RALLY-150 (#172)](https://github.com/Rally-SOEN490/Rally/issues/172). Hosting and the issue's acceptance criteria remain undecided. AI acknowledgment: OpenAI Codex generated the Dockerfile and these instructions.

The root `Dockerfile` packages the Fastify API and Expo web app as separate staging images. Compared with the existing development Dockerfiles, it installs locked dependencies, generates Prisma inside the image, removes development dependencies from the API runtime, and starts Node directly as the non-root `node` user. Node 22 runs the TypeScript source directly, as in the existing API start script. Shared contracts remain at `/shared` to preserve relative imports. PostgreSQL remains external; the development Compose setup is unchanged.

The proposed `web` target adds Nginx solely to serve the existing Expo static export without a development server. This hosting dependency requires team review under `AGENTS.md` before adoption. It runs as the non-root `nginx` user on port 8080. Static pages resolve both their clean URL and `.html` path, with an index fallback for dynamic client routes. Missing Expo assets return 404. The API remains on a separate origin, configured in the web bundle. HTTPS terminates at the hosting ingress. This follows [Expo static export](https://docs.expo.dev/router/web/static-rendering/) and [Nginx file resolution](https://nginx.org/en/docs/http/ngx_http_core_module.html#try_files).

The `migrations` target retains the Prisma CLI and versioned migrations. Run it as one release job against the staging database, and proceed with the API rollout only if it exits successfully. Migrations are not run by every API replica. The default `runtime` target exposes port 3000 and checks `/health`, which also queries PostgreSQL. Node receives shutdown signals directly and uses the existing graceful shutdown handlers.

## Build and run

### Automatic builds

The [Staging images workflow](../../.github/workflows/staging-images.yml) builds all three targets on pull requests targeting `main` and on every push to `main`. It can also be started from Actions using **Run workflow**. Builds use Linux AMD64, cache dependencies per target, and tag images with the full commit SHA. Base images are pinned to digests, and the web build uses Node 24 to meet the Firebase packages' engine requirement.

Pull request builds use placeholder web settings. For builds on `main` and manual runs, add the seven `EXPO_PUBLIC_*` values listed below under **Settings > Secrets and variables > Actions > Variables** as repository variables, using staging values. No backend secrets or database connection are needed to build. The web job fails with the missing variable names if configuration is incomplete; the API and migration jobs can still finish independently.

Successful push and manual builds upload image archives to the workflow run's artifacts, retained for seven days. The web job validates the Nginx configuration on all triggers. Download and unzip the artifact for the desired target, then load it with `docker load --input image.tar`. Run the resulting `rally-api:<commit-sha>`, `rally-web:<commit-sha>`, or `rally-api-migrations:<commit-sha>` image using the runtime configuration below. Use artifacts from the same successful workflow run for a release.

This workflow builds downloadable images; it does not publish to a registry, run database migrations, or deploy. Hosting and registry integration remain separate decisions. Live authentication, database connectivity, and application smoke checks remain required before a staging rollout. The archive approach uses Docker's documented [image export and artifact workflow](https://docs.docker.com/build/ci/github-actions/share-image-jobs/).

### Local builds

From the repository root, with Docker Desktop or Docker Engine running:

```sh
docker build --target migrations -t rally-api-migrations:staging .
docker build -t rally-api:staging .
docker run --rm --env-file apps/api/.env.staging rally-api-migrations:staging
docker run -d --name rally-api-staging --restart unless-stopped --env-file apps/api/.env.staging -p 3000:3000 rally-api:staging
```

To build the web image, set the seven `EXPO_PUBLIC_*` variables below in your shell or CI environment to the staging client's public configuration, then run this command from the repository root (shown as one line so it works in PowerShell and POSIX shells):

```sh
docker build --target web -t rally-web:staging --build-arg EXPO_PUBLIC_API_URL --build-arg EXPO_PUBLIC_FIREBASE_API_KEY --build-arg EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN --build-arg EXPO_PUBLIC_FIREBASE_PROJECT_ID --build-arg EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET --build-arg EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID --build-arg EXPO_PUBLIC_FIREBASE_APP_ID .
docker run -d --name rally-web-staging --restart unless-stopped -p 8080:8080 rally-web:staging
```

`EXPO_PUBLIC_API_URL` must be the HTTPS API address reachable by the user's browser, not a Docker service name. Use the same Firebase project as the API and authorize the staging web domain in Firebase Authentication. Build arguments are public browser configuration, never service-account credentials or backend secrets. The build rejects missing arguments. Rebuild the web image when these settings change; runtime environment variables cannot change an exported bundle. Neither build reads local dotenv files.

Create the ignored `apps/api/.env.staging` using the keys in `apps/api/.env.example`. Use Docker env-file syntax (`KEY=value`, without surrounding quotes). Supply staging-specific values for:

- `DATABASE_URL`: a PostgreSQL address reachable from the container; `localhost` refers to the container itself.
- `FIREBASE_PROJECT_ID`: the staging Firebase project used by the client.
- `RESEND_API_KEY` and `EMAIL_FROM`: a separate staging key and sender on a verified domain.
- `APP_URL` and `CORS_ORIGINS`: the actual staging web origin, with comma-separated origins if needed.
- `ORGANIZER_REVIEWER_EMAILS`: the intended staging reviewers.
- All four `R2_*` settings if profile photo uploads are enabled; use staging storage credentials and a staging bucket.

Keep `NODE_ENV=production` (already set in both images), including on staging, as required by [#314](https://github.com/Rally-SOEN490/Rally/issues/314). The existing API refuses to start without a Resend key in this mode. Keep port 3000 unless the host requires another `PORT`, and adjust the published port accordingly. Configure HTTPS at the hosting ingress. Do not include `TEST_DATABASE_URL` or reuse local development credentials.

The root `.dockerignore` excludes environment files, host dependencies, generated Prisma output, and local agent configuration. Secrets are provided at runtime, never as build arguments. These instructions prepare images only; they do not provision hosting or establish stakeholder approval. Before accepting staging, verify both `/health` endpoints, direct navigation and refresh on tournament URLs, Firebase sign-in, photo uploads if enabled, and organizer email delivery with no review links in logs.
