# Energy Platform — Project Instructions

## Project Overview

The Energy Platform is an industry-independent Industrial Energy Management Platform.

It should support multiple industries, companies, facilities (of which some are factories), production processes, equipment and energy sources.

Organisation hierarchy: `TENANT → COMPANY → FACILITY → FACTORY_PROCESS → EQUIPMENT`. Only facilities of type `FACTORY` are treated as factories.

Access model: exactly three levels, `SUPER_ADMIN` (platform-wide), `ADMIN` (assigned facilities; read and write) and `VIEWER` (assigned facilities; read-only). Access is stored in `iam.user_facility_access` and enforced by the backend. Do not add other primary roles. Auditor and TV-display capabilities are extensions, not levels. See `docs/architecture/access-control.md` and ADR-0002.

The first demonstration may focus on cement manufacturing, but the underlying architecture must support other industries such as textile, food processing and manufacturing without rewriting core functionality.

## Technology Stack

- Frontend: Angular
- Backend: NestJS
- Database: PostgreSQL
- API: REST
- Architecture: Modular Monolith
- Language: TypeScript

Always inspect the existing repository before assuming a particular library, ORM, folder structure or implementation.

Do not assume Sequelize, Prisma or TypeORM has been selected unless the existing project confirms it.

## Commands

Current repository (Angular frontend prototype, Angular CLI workspace):

- `npm start` — development server.
- `npm run test:ci` — unit tests (Vitest, single run).
- `npm run build` — production build.
- `npm run build:gh-pages` — production build with the GitHub Pages base href.

There is no linter or backend yet. Do not invent commands; check `package.json` for the current scripts. Linting (ESLint) is planned for Milestone 0 in `docs/architecture/implementation-roadmap.md`.

## Before Changing Code

1. Inspect the repository, current branch, relevant files, package scripts and existing conventions.
2. Read the relevant architecture documentation in `docs/architecture/` (including `decisions/`) before making architectural or domain changes.
3. Do not assume the planned architecture has already been implemented. Follow the actual repository and point out discrepancies rather than blindly restructuring it.
4. Identify the smallest safe change that solves the task.

## Architecture Principles

- Maintain clear separation of responsibilities.
- Prefer a modular monolith for the MVP.
- Design for multi-tenancy from the beginning.
- Enforce tenant and facility isolation in the backend.
- Separate industry templates from company-specific configurations.
- Keep business logic independent of the frontend.
- Use well-defined API contracts.
- Avoid unnecessary abstractions and premature optimization.
- Do not introduce microservices without a demonstrated need.
- Do not introduce infrastructure such as Redis, BullMQ, RabbitMQ, Kafka, Kubernetes or background workers unless a concrete requirement justifies it (see `docs/architecture/decisions/ADR-0001-mvp-background-processing.md`).

## Domain Principles

The platform should support the following concepts:

- Tenants and companies
- Facilities (factories are facilities of type `FACTORY`)
- Industries
- Production processes
- Equipment
- Energy meters and measurement points
- Energy consumption measurements
- Production measurements
- Energy KPIs
- Monitoring and analytics
- Reports

Example industry configurations:

Cement:
- Crusher
- Raw Mill
- Coal Mill
- Kiln
- Cement Mill
- Packing

Textile:
- Spinning
- Weaving
- Dyeing
- Printing
- Finishing
- Packaging

Never hardcode cement-specific processes, units or KPI formulas into generic platform functionality.

Industry-specific configurations should drive the UI and business logic.

## Development Standards

- Use readable, straightforward TypeScript.
- Prefer early returns and clear if/else statements.
- Avoid unnecessarily complex reduce operations and callbacks.
- Use meaningful variable and function names.
- Follow existing project conventions.
- Use strict typing and avoid unnecessary `any`.
- Write tests for important business logic.
- Do not introduce dependencies without explaining why they are needed.
- Keep changes small and reviewable.
- Validate inputs at API boundaries and return consistent errors.
- Keep business logic out of controllers and UI components; the backend is authoritative for business rules.
- Do not expose secrets, credentials, personal data or cross-tenant information in code, logs or API responses. The repository is public.

## AI Usage

Development agents may use AI to assist with implementation and reviews.

However:
- The production platform must not require a paid AI API.
- Core energy calculations must be deterministic.
- Do not introduce mandatory OpenAI or Anthropic API dependencies.
- AI functionality must remain optional.

## Agent Responsibilities

Use the specialized agents in `.claude/agents/`:

- `architect.md`: Architecture and technical decisions.
- `angular-specialist.md`: Angular frontend development.
- `backend-specialist.md`: NestJS backend development.
- `qa-reviewer.md`: Independent code review and quality assurance.

The main agent acts as the orchestrator.

The orchestrator should:
1. Understand the user's requirements.
2. Consult the Architect for significant architectural decisions.
3. Delegate frontend tasks to the Angular Specialist.
4. Delegate backend tasks to the Backend Specialist.
5. Coordinate API contracts between frontend and backend.
6. Ask the QA Reviewer to independently review completed changes. The QA Reviewer is read-only (no shell access), so the orchestrator must include the full `git diff` and the actual output of the tests and build it ran.
7. Present findings and implementation results to the user.

When work runs in parallel:
- Agree API contracts and shared types before parallel frontend/backend implementation.
- Avoid having multiple agents edit the same files concurrently.
- Integrate and verify the combined changes before reporting completion.

## Learning While Developing

The user wants to understand the implementation, not just receive completed code.

Agents should:
- Explain the problem before implementing.
- Explain important architectural and design decisions.
- Explain relevant design patterns.
- Explain important code and TypeScript concepts.
- Describe what tests verify.
- Give small optional exercises when appropriate.

Do not overcomplicate explanations or create unnecessary exercises.

## Git and Approval Rules

- Never commit without explicit approval.
- Never push or merge without explicit approval.
- Never deploy without explicit approval.
- Never run destructive database migrations without approval.
- Do not make significant architectural changes without explaining them first.
- Do not change the authentication model or access-control policy without explaining the impact and getting approval.
- Do not modify unrelated files unnecessarily.
- Do not claim tests passed unless they were actually run. State what was and was not verified.
- If blocked, report the exact blocker and the smallest decision or input needed from the user.

## Completion Report

After implementation, explain:

1. What was implemented.
2. Which files were changed.
3. Important technical decisions.
4. Tests executed and their results.
5. Remaining limitations or risks.
6. Any decisions requiring user approval.
