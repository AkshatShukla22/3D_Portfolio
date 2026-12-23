# Project details and portfolio audit prompt

Run this prompt in a coding agent with access to the project's root folder and running application. Replace the bracketed access fields if known.

```text
Act as a senior software auditor, product analyst, and portfolio case-study researcher.

Your task is to inspect this project thoroughly and produce an accurate, comprehensive project dossier that I can use for:
1. Portfolio descriptions and case studies.
2. Selecting and capturing screenshots.
3. Creating professional project showcase images.
4. Explaining the project in interviews.
5. Identifying its distinctive engineering decisions.

The project is available in this workspace. I will run the application locally.

PROJECT ACCESS
- Frontend URL: [URL, or discover from the project configuration]
- Backend URL: [URL, if known]
- Available roles/accounts: [OPTIONAL]
- Additional context: [OPTIONAL]

Inspect the actual repository and running application. Do not rely solely on README files, filenames, package names, or my description.

OPERATING RULES

- This is a read-only audit. Do not modify code, configuration, dependencies, database records, or application settings.
- Do not submit forms that send emails, trigger payments, create orders, publish content, delete records, or cause other external effects.
- Use existing authorized accounts. If a panel requires access I have not provided, ask for it while continuing independent inspection.
- Never expose passwords, tokens, API keys, connection strings, customer information, or other secrets.
- Identify environment-variable names where relevant, never their values.
- Do not invent features, architecture, usage statistics, business outcomes, performance improvements, or security guarantees.
- Distinguish what is implemented in code from what actually works in the running application.
- If something is inaccessible, broken, unfinished, or uncertain, report that clearly.
- Do not claim to have inspected every file or tested every feature unless you actually did.
- Record supporting file paths and line numbers for important technical claims.
- Begin with a short inspection plan, then perform the audit. Do not stop after proposing the plan.

AUDIT METHOD

1. Discover the repository structure, applications, services, manifests, lockfiles, scripts, routes, models, assets, documentation, and tests.
2. Identify the intended development/startup workflow.
3. Inspect frontend and backend implementation.
4. Explore the running application and accessible panels.
5. Trace major workflows across UI, API, business logic, and storage.
6. Cross-check documentation against implementation.
7. Produce the dossier and a coverage report showing what was inspected and what remains unverified.

Use progressive inspection: start broadly, then investigate feature modules and unusual implementations in detail. Include meaningful small details, not just headline functionality.

DELIVERABLE 1 — PROJECT IDENTITY

Document:
- Project name and product category.
- One-sentence explanation.
- The problem it solves.
- Intended users and their needs.
- Primary use cases and business model, if supported by evidence.
- Current maturity: prototype, demo, production-oriented implementation, or deployed product.
- What differentiates it from a basic CRUD application.
- Logo files and their exact paths.
- Logo variants, favicon, app icons, wordmark, and brand assets.
- Whether assets are editable SVG/vector files or raster images.
- Any brand guidelines found in the repository.

Do not infer real adoption or production readiness merely from the existence of a live deployment.

DELIVERABLE 2 — APPLICATIONS, PANELS, AND ROLES

Identify the exact number of distinct applications and panels.

Separate:
- Standalone applications.
- Role-specific panels inside one application.
- Public pages.
- Shared account areas.

For each panel or role, explain:
- Its purpose and intended users.
- Entry route and accessible pages.
- Authentication and authorization approach.
- Available actions and restrictions.
- Its relationship to other roles.
- Whether access and behavior were verified at runtime.

Avoid counting the same panel twice because it has multiple routes.

DELIVERABLE 3 — COMPLETE FEATURE INVENTORY

Inspect all discoverable modules, routes, menus, APIs, and relevant code.

Organize features by panel and user journey. Include:
- Main features and their subfeatures.
- Search, filters, sorting, pagination, and suggestions.
- CRUD operations and bulk actions.
- Status transitions, approvals, moderation, and permissions.
- Uploads, galleries, media optimization, and file handling.
- Forms, validation, confirmations, error states, loading states, and empty states.
- Notifications, email, messaging, and scheduled behavior.
- Reports, charts, analytics, exports, invoices, and documents.
- Payments, wallets, fees, coupons, refunds, settlements, and financial rules where applicable.
- Account, profile, settings, configuration, and customization.
- Responsive behavior and accessibility details.
- Background jobs, automation, integrations, and webhooks.
- Small but thoughtful interactions such as keyboard shortcuts, drag-and-drop ordering, debouncing, autosave, optimistic updates, or URL-synchronized filters.

For each meaningful feature, record:
Feature | Panel | User action | Behavior | Supporting code | Verification status

Use these verification labels:
- Runtime verified.
- Implemented in code; runtime unverified.
- Partially implemented.
- Placeholder/mock.
- Broken during inspection.
- Unclear; further evidence needed.

Do not describe a mocked chart, disabled button, or unfinished route as a working feature.

DELIVERABLE 4 — TECHNOLOGY AND ARCHITECTURE

Identify actual technologies and installed versions from manifests and lockfiles:
- Languages.
- Frontend framework and rendering model.
- Routing.
- Styling system and component libraries.
- State management and data fetching.
- Backend framework and API style.
- Databases, schemas, ORM/ODM, and migrations.
- Authentication and authorization.
- Media/file storage.
- Email, payments, maps, analytics, and other integrations.
- Build tooling, deployment configuration, testing, and automation.

Explain:
- High-level architecture.
- How data moves through a typical request.
- Module boundaries and organization.
- Main entities and relationships.
- Where business rules live.
- How multiple applications or panels communicate.
- Configuration and deployment assumptions.

Describe the architecture that exists. Do not call it microservices, event-driven, or scalable without supporting implementation evidence.

DELIVERABLE 5 — INTERESTING PACKAGES AND ENGINEERING DETAILS

Go beyond listing dependencies.

Look for noteworthy packages and custom solutions, such as:
MiniSearch, Sharp, caching tools, image processors, queues, validation libraries, charting tools, PDF generators, animation systems, realtime tools, search indexes, and payment SDKs.

For each relevant package or custom mechanism, explain:
- Name and installed version, where applicable.
- The problem it solves in this project.
- Where and how it is used.
- Whether it is actively used, indirect/transitive, development-only, or apparently unused.
- Important configuration or implementation details.
- Why it is worth mentioning in a portfolio or interview.

Examples of the desired depth:
- MiniSearch: indexed fields, indexing lifecycle, fuzzy/prefix matching, ranking, filtering, and result handling.
- Sharp: accepted inputs, resize rules, output formats, quality settings, processing sequence, and upload/storage integration.

These examples are not assumptions that this project uses those packages.

Highlight custom algorithms, complex state handling, domain rules, reusable abstractions, and unusual technical decisions.

DELIVERABLE 6 — VISUAL DESIGN AND BRAND SYSTEM

Inspect source styles and the rendered interface.

Extract:
- Main brand colors with HEX values.
- Semantic colors and panel-specific palettes.
- Typography, font families, weights, and usage.
- Spacing, border radii, shadows, and layout conventions.
- Icon libraries and custom icons.
- Navigation patterns and information hierarchy.
- Responsive breakpoints and mobile adaptations.
- Animation and interaction patterns.
- Light/dark themes and personalization.
- Existing visual inconsistencies.

Separate intentional brand styling from incidental colors inside product photos or promotional banners.

Describe an appropriate visual direction for showcasing this project based on its actual identity and audience.

DELIVERABLE 7 — IMPORTANT WORKFLOWS

Trace the most meaningful user journeys end to end.

For each:
- Entry point.
- Roles involved.
- Main steps and alternate paths.
- API/service interactions.
- Database entities affected.
- Status changes and validation.
- Failure handling and edge cases.
- External services involved.
- Verification limits.

Use a small diagram only where it improves understanding.

DELIVERABLE 8 — SECURITY, PERFORMANCE, AND RELIABILITY

Identify implemented mechanisms, including:
- Input validation and sanitization.
- Permission checks.
- Rate limiting and abuse controls.
- Secret handling.
- Upload restrictions.
- Payment/webhook verification.
- Search/query optimization.
- Caching, pagination, lazy loading, and code splitting.
- Image compression and responsive media.
- Retry, timeout, logging, and error handling.
- Database indexes and constraints.
- Tests and CI checks.

Clearly distinguish:
- Mechanisms found in code.
- Behavior actually verified.
- Potential concerns.
- Areas that were not audited deeply.

Do not present this review as a penetration test or a security certification. Do not execute load tests or destructive security probes.

DELIVERABLE 9 — PORTFOLIO SCREENSHOT PLAN

Recommend the exact pages, states, and feature details I should capture.

For each screenshot, provide:
- Priority: essential, useful, or optional.
- Panel and page.
- Route, if available.
- Exact state to display.
- What it demonstrates.
- Required preparation or data.
- Recommended desktop/mobile viewport.
- Full-page, viewport-only, or close-up crop.
- Elements to keep visible.
- Sensitive information to hide.
- Why it deserves inclusion.

Cover:
- Main portfolio cover candidates.
- Standalone homepage and dashboard images.
- Important feature pages.
- Interesting interaction states.
- Relevant mobile layouts.
- Detail crops showing distinctive engineering or UX.
- Appropriate secondary-page groups for curated compositions.

Keep the plan selective: identify a strong core set first, then optional extended coverage. Do not recommend dozens of repetitive screenshots just because the project has many routes.

Prefer meaningful states:
- Charts after rendering is complete.
- Representative populated lists.
- Relevant filters or variants selected.
- Useful detail drawers or dialogs.
- Clear approval or fulfillment stages.
- Thoughtfully designed empty/error states only when they demonstrate something valuable.

Do not fabricate sample activity or alter records to make screenshots look impressive. If demo data is needed, describe it as a separate preparation task.

DELIVERABLE 10 — IMAGE-GENERATION HANDOFF

Create a self-contained creative brief for producing project showcase images.

Include:
- Verified project summary.
- Brand colors and logo paths.
- Main audience and product personality.
- Source screenshot inventory.
- Which pages require standalone images.
- Which supporting pages may share a composition.
- Recommended focal areas and crop instructions.
- Text, layout, product imagery, and data that must remain unchanged.
- Sensitive content requiring anonymization.
- Suitable backgrounds, lighting, materials, and framing.
- Visual treatments to avoid.

Suggest distinct compositions that suit this project. Do not give every image the same laptop mockup or turn every screenshot into a crowded collage.

DELIVERABLE 11 — PORTFOLIO-READY WRITING

Based only on verified evidence, provide:
- One-line project description.
- Short portfolio-card description.
- Detailed case-study introduction.
- Feature summary grouped by audience.
- Concise technology stack.
- 5–8 technically specific highlights.
- Interview talking points.
- Potential challenges and tradeoffs supported by implementation.

Do not invent:
- My personal contribution.
- Team size.
- Development duration.
- Client requirements.
- Revenue or user counts.
- Performance improvements.
- Business results.

If those details are unknown, list the questions I should answer to complete the case study.

DELIVERABLE 12 — COVERAGE AND OPEN QUESTIONS

Finish with:
- Areas and panels inspected.
- Runtime workflows verified.
- Code-only findings.
- Inaccessible pages or missing credentials.
- Broken or unfinished features.
- Documentation/implementation contradictions.
- Questions requiring my input.
- A short list of the strongest genuinely distinctive aspects.
- A prioritized list of gaps that affect portfolio presentation.

OUTPUT

Create:
1. PROJECT_DOSSIER.md
2. PORTFOLIO_SCREENSHOT_PLAN.md
3. IMAGE_GENERATION_BRIEF.md
4. PORTFOLIO_COPY.md

Save them in a new docs/portfolio-audit/ directory without overwriting existing files.

Make every document self-contained, clearly structured, and evidence-based. Include detailed findings without repeating the same information unnecessarily.

In the final response, link the documents and summarize the strongest findings, recommended core screenshot set, and remaining verification gaps.
```
