#!/bin/sh
set -e

if [ "${RUN_DB_PUSH:-true}" = "true" ]; then
  echo "[entrypoint] Ensuring Stripe billing columns exist safely..."
  node ./prisma/pre-push-stripe.mjs
  echo "[entrypoint] Syncing database schema with Prisma..."
  /prisma-cli/node_modules/.bin/prisma db push --skip-generate
  echo "[entrypoint] Ensuring base SaaS plans exist..."
  node ./prisma/seed-plans.mjs
  echo "[entrypoint] Ensuring public demo exists..."
  node ./prisma/ensure-demo.mjs || echo "[entrypoint] WARNING: demo setup failed; continuing startup."
fi

echo "[entrypoint] Starting Next.js standalone server..."
exec node server.js
