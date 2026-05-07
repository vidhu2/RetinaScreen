# RetinaScreen

AI-powered retinal anemia detection platform for clinicians — upload retinal fundus images and get instant OMBCNN-based anemia classification, risk scoring, explainable AI visualizations, and downloadable PDF reports.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm --filter @workspace/retinascreen run dev` — run the frontend
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string, `SESSION_SECRET` — JWT signing secret

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, TailwindCSS, shadcn/ui, Recharts, framer-motion, jspdf
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Auth: JWT (bcryptjs + jsonwebtoken), localStorage token storage
- Validation: Zod (`zod/v4`), `drizzle-zod`
- AI Inference: Simulated OMBCNN multi-branch CNN (vascular, optic disc, texture, color branches)
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI contract (source of truth)
- `lib/db/src/schema/` — DB schema (users.ts, analyses.ts)
- `artifacts/api-server/src/routes/` — Express routes (auth, analyses, dashboard, users)
- `artifacts/api-server/src/lib/inference.ts` — OMBCNN inference engine
- `artifacts/api-server/src/middlewares/auth.ts` — JWT auth middleware
- `artifacts/retinascreen/src/` — React frontend

## Architecture decisions

- JWT tokens stored in localStorage under "retinascreen_token"; custom-fetch.ts reads it for all API calls
- OMBCNN inference is deterministic based on image content hash + patient age (seeded PRNG for reproducibility)
- Risk levels: high (≥0.75), moderate (≥0.55), low (≥0.35), safe (<0.35) fusion scores
- PDF reports generated client-side using jspdf — no server-side PDF generation needed
- Orval codegen: `indexFiles: false` on zod config + post-gen script fixes index.ts (avoids duplicate export conflicts)

## Product

- Splash screen → Auth (Sign In / Register) → Dashboard with sidebar
- Overview: stats cards + bar chart (weekly trend) + pie chart (risk distribution) + recent analyses
- New Analysis: patient form + drag-and-drop image upload → AI inference → results with branch scores + PDF download
- History: paginated analyses table with view/delete
- Profile: user info update

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Always run codegen after changing openapi.yaml: `pnpm --filter @workspace/api-spec run codegen`
- Codegen script patches `lib/api-zod/src/index.ts` after orval runs to avoid duplicate export errors
- Run `pnpm --filter @workspace/db run push` after schema changes

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
