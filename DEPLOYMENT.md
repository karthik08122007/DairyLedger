# Deployment
Use Node 24. Install with npm ci. Run npm run lint, npm test, npm run build and npm run e2e -- --workers=1. For loopback development run npm run local after building.

Production requires approval for both SQL files and a restricted login. Check for collisions first and preserve existing project data and authentication settings. Store a TLS pool connection for dairy_api and the variables listed in .env.example in Vercel. Keep secrets server-side. Use a random cron token. Allow the exact production origin in Auth redirect settings.

Deploy from the project root so Vercel includes api/dairy.ts, the manifest, service worker and schedule. Verify config, refusal of unauthorized requests, sign-in, two-device replay, portal isolation, cron runs and recovery with synthetic data. Keep the previous deployment for rollback. Pause writes and preserve pending exports before rollback. Never drop tables during application rollback.

## Deployment record
The existing production domain is https://dist-six-rose-83.vercel.app. Vercel runs the Node function in bom1. The database URL uses the Supabase transaction pool without sslmode parameters. DB_CA_BASE64 contains the base64-encoded Supabase root certificate. The driver verifies the chain and hostname. Review CA renewal before April 2031.

Both migrations have already run in milk-billing. Do not replay them. Keep any follow-up SQL in new numbered migrations. The project carries other data and uses shared Auth. Check redirect settings before enabling public onboarding.

## Automatic deployments

The private [DairyLedger repository](https://github.com/karthik08122007/DairyLedger) is linked to the existing Vercel project named `dist`. A push to `main` triggers a production build from the repository root. Vercel serves the successful build at [DairyLedger](https://dist-six-rose-83.vercel.app/). Use a separate branch for previews. Production secrets stay in Vercel. Database migrations require a separate reviewed operation.
