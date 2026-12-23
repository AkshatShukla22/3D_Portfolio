---
trigger: always_on
---

# Portfolio Development Rules — Akshat Shukla

## 1. Core Objective

Build a complete, production-ready personal portfolio for Akshat Shukla, a Software Developer (use "Software Developer", not "Full Stack Developer").

This is a real portfolio intended for recruiters, hiring managers, freelance clients, and other developers. It must feel individually designed, professionally engineered, fast, accessible, secure, and ready to deploy.

These rules apply to every implementation, modification, refactor, component, page, API, and configuration file.

**Priority order:** Security and correctness → maintainable architecture → design fidelity → accessibility and responsiveness → performance → animation and polish.

Never sacrifice engineering quality for visual effects or development speed.

## 2. Visual Direction, Design Identity, and Color System

Follow the supplied portfolio reference image as the primary visual direction.

### Visual Direction
- **Theme:** Dark editorial developer portfolio: black/deep-black base, crimson red accents, off-white text.
- **Reference fidelity:** Reference-inspired, but not copied pixel-for-pixel. Adapt simplicity and spatial composition; never copy novelty ideas literally.
- **Tone:** Should feel custom-designed, cinematic, premium, and typography-led—not like a generic SaaS or AI template.
- **Typography pairing:** Use condensed bold display type for major headings; pair it with readable sans-serif body text.
- **Composition:** Oversized type, strong alignment, asymmetrical layouts, thin dividers, deliberate negative space.
- **Red usage:** Red is an accent only: use it for numbers, strokes, stars, arrows, highlights, and small emphasis.

### Palette
Use this exact design palette:

- Primary background: `#070707`
- Deep background: `#020101`
- Primary crimson: `#750D11`
- Bright red accent: `#C8102E`
- Muted burgundy: `#50181A`
- Primary text: `#F2F0EF`
- Secondary text: `#9C8D88`
- Borders and dividers: `#251012`

Define these colors centrally using CSS custom properties in an external stylesheet. Do not scatter color values throughout components.

### Strict Font Hierarchy & Roles
Always follow the established font roles across every section:
- **Royal serif (`var(--font-royal)`):** Reserved for identity, developer name, chapter titles, and elegant editorial accents.
- **Condensed display (`var(--font-condensed)` / `var(--font-display)`):** For major headlines, oversized display text, and primary section labels.
- **Readable body (`var(--font-body)`):** For paragraphs, narrative descriptions, and fluid reading.
- **Monospace (`var(--font-mono)`):** Reserved strictly for technical details, code elements, line numbers, and terminal/system metadata.

### Lighting & Gradient Source of Truth
- The Tech Stack's dark crimson gradient is the portfolio-wide source of truth for lighting, accents, glows, and card finishes. All sections must harmonize with this lighting rather than introducing ad-hoc, disparate gradients.

### Design Principles
- Predominantly black, crimson, and off-white.
- Oversized, bold, condensed editorial typography.
- Asymmetrical layouts and intentional negative space.
- Thin dividers, numbered sections, strong alignment, and layered imagery.
- Restrained red accents and carefully controlled contrast.
- Cinematic, sophisticated, typography-led visual storytelling.
- Consistent spacing, typography, radii, and transitions.
- Use a restrained font pairing: a condensed display font and a highly readable sans-serif.
- Load fonts efficiently and provide system fallbacks.

Avoid:
- Generic AI-generated portfolio aesthetics.
- Generic SaaS landing-page layouts or metric dashboard cards.
- Excessive cards, pill-shaped containers, and unnecessary rounded corners.
- Purple-blue gradients, neon effects, rainbow colors, and glassmorphism.
- Unnecessary floating blobs, random decorative shapes, and excessive glow.
- Fake statistics, fabricated testimonials, invented achievements, and placeholder content presented as real.
- Animations that interfere with reading, navigation, or usability.

The result must resemble a custom-designed editorial portfolio, not a generated template.

## 3. Section Consistency

The page should feel like one continuous visual world; users should not feel a hard background or style change when moving between sections.

- Sections should be identifiable through composition, typography, layout shifts, and content—not large boxed backgrounds.
- Use the crimson star divider (`✦ · ✦ · ✦`) between sections as the consistent section boundary.
- Navbar, Hero, About, Projects, Tech Stack, Education, Experience, and Contact must use the same black/crimson/off-white system, spacing rhythm, borders, and typography.
- Avoid excessive card containers, heavy borders, rounded boxes, blobs, glass effects, neon, or random decoration.
- Never treat any section as an isolated design. Every section is part of one unified editorial system and must maintain the continuous-page flow.

## 4. Portfolio Structure and Section Requirements

Implement the following sections as appropriate to the approved design:

1. Hero / introduction.
2. About me.
3. Selected projects.
4. Tech stack / skills and technologies.
5. Education and certifications.
6. Experience and professional journey.
7. Development workflow.
8. Services for freelance clients, if relevant.
9. Optional technical writing and achievements.
10. Contact and footer.

The homepage should prioritize the hero, projects, professional capabilities, and contact information.

### Hero Requirements
- Hero fills the viewport below the navbar: `100vh - navbar height`.
- No unwanted scroll to see the complete hero.
- Portrait and giant background type are the focus.
- Name must be highly visible with a royal/editorial font treatment.
- “Hello, I’m” has a distinct supporting font/color.
- Use “Software Developer,” not “Full Stack Developer.”
- Keep hero animations smooth; reveal on entry and exit gracefully on scroll.
- Social icons: noticeable but no background or border.

### About Section Requirements
- Implement as a dedicated component in `frontend/src/components/sections/AboutSection.jsx` with its own scoped styles in `AboutSection.module.css`. Never inline large section JSX in `HomePage.jsx` or bloat `HomePage.module.css`.
- Adapt the simplicity, proportion, and composition of reference designs to the dark royal theme—never copy reference ideas literally.
- Architecture:
  - Left column: A clean, restrained developer terminal console (`profile.tsx — akshat@portfolio`) with line numbers, minimal command output, and an intentionally cropped portrait (never a full poster).
  - Right column: Clean editorial greeting (`HELLO, I’M AKSHAT.`), a concise and authentic introduction, and a restrained row of core technologies (e.g., React, Node.js, MongoDB, REST APIs) with clean icons and subtle notes.
- Restrained vertical footprint: maintain disciplined padding, card dimensions, and typography sizing so the section does not balloon in height.
- No redundant CTAs: do not duplicate project or contact buttons that already exist in the hero, navbar, or adjacent sections.
- Keep the visual world continuous: harmonize the section's background and lighting with the rest of the page.

### Project Section Requirements
- First three projects use the alternating editorial layout:
  1. Text left / image right
  2. Image left / text right (Project 02 text must sit on the right side)
  3. Text left / image right
- Project 02 text must sit on the right side.
- Top project previews use the same landscape ratio as the lower project cards, including responsive layouts.
- Project names should be large, high-contrast, and theme-consistent.
- Images/previews should be prominent enough to avoid empty side space.
- More projects appear beneath the top three in compact reference-style project cards.
- Use real project content only: DriveDeal, AITopedia, Respawn Hub, Medicare, etc. Do not invent achievements, screenshots, stats, or links.

### Tech Stack Requirements
- Styled like the supplied reference:
  - small top label bar;
  - large left TECH / STACK display text;
  - grouped technology tiles on the right;
  - red/black/off-white visual treatment.
- Remove the right quote panel.
- The left Tech Stack statement is sticky on desktop while the technology groups scroll; it releases when the section ends.
- TECH and STACK use tall condensed lettering with dark bottom gradients.
- Technology tiles should animate in clearly and sequentially.

### Additional Section Guidelines
- The education, experience, and workflow sections should use editorial layouts, timelines, numbered steps, and thin dividers.
- The contact section should have a strong closing headline and clearly accessible contact links.
- Do not invent missing content. Use clearly marked editable content or ask for the required information.

## 5. Prohibited Anti-Patterns & Critical Design Guardrails (Lessons Learned)

These anti-patterns are strictly prohibited across all present and future implementations:

1. **Never place large section JSX (~100+ lines) directly into `HomePage.jsx`:** Always extract dedicated sections into `src/components/sections/SectionName.jsx`.
2. **Never add large section-specific CSS blocks to `HomePage.module.css`:** Keep page stylesheets lean and orchestrational; section styling belongs strictly in `SectionName.module.css`.
3. **Never copy reference concepts literally:** Adapt the simplicity, elegance, and spatial composition to the dark royal theme. Do not literally clone novelty ideas like lanyards, hanging ID clips, barcodes, or fake passes.
4. **No over-designed novelty card elements:** Prohibit gimmicky lanyard straps, faux status indicators, fake serial numbers, barcodes, "verified developer" badges, or decorative corner tabs that distract from real developer credentials.
5. **No fake or distracting interface data:** Never invent fake statistics, fictional serial numbers, or distracting interface information that detracts from the actual introduction.
6. **No dashboard or SaaS aesthetic:** Avoid large engineering cards, metric boxes, and multi-box matrices that make personal sections feel like an analytics dashboard or SaaS marketing product.
7. **No redundant action buttons:** Do not add duplicate project or contact buttons when those actions are already prominently featured in the hero, navbar, and surrounding sections.
8. **Avoid competing focal points:** Maintain a clear, singular visual hierarchy. Do not have headings, paragraphs, multiple cards, images, badges, and buttons all fighting for attention simultaneously.
9. **Control section height and padding:** Keep vertical padding, card dimensions, and line-height disciplined to prevent sections from becoming taller than necessary.
10. **Intentionally crop portrait imagery:** Crop portraits purposefully for their container ratio (e.g., focused head/shoulder framing via `object-fit: cover` and position) instead of displaying the hero asset like an uncropped full poster.
11. **Strictly follow established font roles:**
    - **Royal serif (`var(--font-royal)`):** Reserved for identity and chapter elegance.
    - **Condensed display (`var(--font-condensed)` / `var(--font-display)`):** For bold display headings.
    - **Readable body (`var(--font-body)`):** For paragraphs.
    - **Monospace (`var(--font-mono)`):** Strictly for technical/code details.
12. **Tech Stack crimson gradient is the source of truth:** All gradients, accents, and glows across the portfolio must align with the Tech Stack's established crimson gradient system rather than introducing ad-hoc mismatched colors.
13. **Preserve the continuous-page feeling:** Never visually separate or box off a section from nearby sections. Every section must exist as part of one continuous visual world without hard style changes.
14. **Bottom-Right Toaster Feedback Rule (Mandatory across the entire project):**
    - Never render inline error/success alert banners or text boxes inside forms, modal dialogs, or dashboard cards.
    - All operation feedback (form submissions, authentication errors/successes, CRUD operations, copy-to-clipboard, API failures) must be presented via a global Toaster notification anchored strictly at the **bottom-right** of the screen (`bottom: 1.5rem; right: 1.5rem;`).
    - Never use native browser `alert()` or `confirm()` dialogs for feedback messages.
    - The toaster must follow the portfolio's dark editorial design tokens (`#070707`/`#020101` base, crimson `#C8102E` or emerald accent borders, clear typography, smooth entrance/exit transitions, auto-dismiss, and manual dismissal).

*(Implementation Note: In `AboutSection`, the console height shift and inconsistent About gradient from subsequent redesign iterations have already been corrected. Maintain the corrected implementation and do not alter working features).*

## 6. Human-Crafted Design Standard

Every design decision must have a clear purpose.

- Establish a consistent visual hierarchy.
- Use deliberate spacing and alignment.
- Ensure headings, paragraphs, buttons, and images feel compositionally related.
- Prefer distinctive layouts over repeated component patterns.
- Use authentic project screenshots and approved imagery whenever available.
- Use restrained transitions and meaningful hover states.
- Make interactions feel responsive without becoming distracting.
- Avoid excessive animation libraries and unnecessary dependencies.
- Never add effects merely because they look impressive in a demo.
- Do not add random UI sections just to make the page longer.

Do not imitate the reference image pixel-for-pixel. Adapt its visual language to a developer portfolio.

The site must look professionally art-directed on desktop and remain carefully composed on mobile.

## 7. Mandatory CSS Rules

**External CSS only. Inline CSS is prohibited.**

This applies to every frontend component and page.

- Never use HTML `style` attributes.
- Never use React's `style={{ ... }}` prop.
- Never place large CSS blocks inside JavaScript or JSX.
- Never use JavaScript-generated inline styles to bypass this restriction.
- Never use inline event-handler attributes.
- Do not use CSS-in-JS unless explicitly approved.
- Do not add arbitrary CSS overrides to patch poorly structured styles.

Use external `.css` files or external CSS Modules (`.module.css`), consistently with the chosen project architecture.

Use reusable CSS classes, custom properties, responsive breakpoints, and shared design tokens.

Organize styles by purpose:
- Global reset and base styles.
- Design tokens.
- Typography.
- Layout and utilities.
- Shared components.
- Feature-specific styles.
- Page-specific styles.
- Responsive rules.

Keep selectors understandable and avoid excessive specificity, duplicated declarations, and `!important`.

Use `clamp()` where appropriate for fluid typography and spacing.

Do not create a separate stylesheet for every trivial element. Group related styles logically.

## 8. Project Architecture and Folder Structure

First inspect the existing repository, package files, framework, and deployment configuration.

Preserve working architecture unless there is a documented reason to change it. Do not replace the existing stack or rebuild working features unnecessarily.

Separate components, pages, data, styles, assets, business logic, API clients, validation, and configuration.

For a React + Vite frontend, use a structure similar to:

```text
project/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── common/
│   │   │   ├── layout/
│   │   │   │   ├── Navbar.jsx
│   │   │   │   └── Footer.jsx
│   │   │   └── sections/
│   │   │       ├── AboutSection.jsx
│   │   │       ├── AboutSection.module.css
│   │   │       ├── EducationSection.jsx
│   │   │       ├── EducationSection.module.css
│   │   │       └── ... (dedicated section components)
│   │   ├── pages/
│   │   │   ├── HomePage.jsx (orchestrator only)
│   │   │   └── HomePage.module.css (orchestration styles only)
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── data/
│   │   ├── utils/
│   │   ├── styles/
│   │   ├── constants/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── .gitignore
│   └── package.json
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── middleware/
│   │   ├── validators/
│   │   ├── utils/
│   │   ├── app.js
│   │   └── server.js
│   ├── tests/
│   ├── .env.example
│   ├── .gitignore
│   └── package.json
├── docs/
├── .gitignore
├── README.md
└── deployment configuration
```

This is a reference structure, not a reason to introduce a backend into a project that does not need one.

Adapt extensions, folders, routing, and configuration to the existing stack. Do not create empty folders or unnecessary abstraction layers.

### Section and Reusable Components Architecture

- **Dedicated Section Components:** Every distinct section of the page (Hero, About, Projects, Skills, Education, Experience, Contact) must be extracted into its own dedicated component under `frontend/src/components/sections/` paired with its own `.module.css`.
- **Lean Page Files:** `HomePage.jsx` and `HomePage.module.css` are orchestrators only. Never inline section markup or dump section-specific CSS into page-level files.
- Build shared components for repeated UI patterns.
- Keep components focused on one responsibility.
- Pass variable content through props or structured data.
- Separate presentation from business logic.
- Avoid giant components and deeply nested conditional JSX.
- Avoid duplicating markup simply to change text or images.
- Do not over-engineer simple components.

Use semantic HTML and predictable component APIs.

## 9. Content Management and Data Separation

Keep portfolio content separate from layout wherever practical.

Store project details, skills, experience, social links, and navigation data in appropriate structured modules.

Do not hardcode the same content in multiple components.

If an existing or explicitly requested admin editor is part of the project:
- Use validated forms and authenticated administrative APIs.
- Protect write operations on the server.
- Validate uploads, URLs, text lengths, and accepted file types.
- Restrict administrative permissions.
- Do not trust frontend-only authorization.
- Keep public portfolio data separate from private administrative data.
- Never expose admin credentials, internal configuration, or private records to public endpoints.

Do not build an admin panel, database, or CMS unless it is part of the approved scope.

## 10. Environment Variables and Secret Management

Use environment variables for configuration that changes between local development, testing, staging, and production.

### Frontend

For Vite projects:
- Public client-side configuration may use `import.meta.env`.
- Only intentionally public values may use the `VITE_` prefix.
- Never put database passwords, SMTP passwords, private API keys, signing secrets, admin passwords, or private service credentials in `VITE_` variables.
- Any `VITE_` variable can be exposed in the browser bundle.
- Keep public configuration minimal.
- Use `.env.example` with placeholder values.

Example:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

### Backend

Load server-side environment variables using the appropriate configuration mechanism.

Example:

```env
PORT=5000
NODE_ENV=development
DATABASE_URL=
JWT_SECRET=
FRONTEND_URL=http://localhost:5173
```

These names are examples; use only the variables actually required by the selected stack.

Rules:
- Never commit real `.env` files.
- Add `.env`, `.env.*`, and secret-bearing files to `.gitignore`, while explicitly allowing safe `.env.example` templates.
- Never print secrets in logs or error messages.
- Never send private environment variables to the client.
- Validate required environment variables at application startup.
- Fail safely and clearly if required production configuration is missing.
- Keep separate development and production configurations.
- Use the hosting provider's secret manager or environment-variable settings for production deployments.
- Never embed secrets in source code, Docker images, build arguments, Git history, or public repositories.
- Rotate any secret that has accidentally been committed or exposed.

A frontend `.env` file is not a secure vault. Backend-only credentials must remain on the server.

## 11. Backend Security

If a backend exists, implement security appropriate to its actual functionality and threat model.

- Validate all untrusted input on the server.
- Use allowlisted validation schemas for request bodies, query parameters, and route parameters.
- Reject malformed requests and unexpected fields where appropriate.
- Use parameterized database operations or safe ORM methods.
- Prevent injection vulnerabilities and unsafe query construction.
- Implement authentication only where required.
- Enforce authorization on every protected server-side operation.
- Apply least-privilege database and service permissions.
- Configure CORS using explicit trusted production origins.
- Never treat CORS as authentication.
- Apply reasonable request-body size limits.
- Rate-limit sensitive endpoints, authentication routes, and public forms.
- Use secure HTTP headers, such as those provided by an appropriately configured security middleware.
- Prevent mass assignment and unauthorized property updates.
- Use safe file-upload handling, strict file-type and size validation, and secure storage.
- Avoid exposing stack traces, internal file paths, SQL errors, or infrastructure details to clients.
- Handle errors centrally with consistent response formats.
- Avoid logging passwords, access tokens, session identifiers, and personal data.
- Use HTTPS in production.
- Configure trusted proxy handling correctly when deployed behind a reverse proxy.
- Use secure, HttpOnly, appropriately configured SameSite cookies if cookie-based sessions are used.
- Protect cookie-authenticated state-changing requests against CSRF.
- Use appropriate password hashing, session management, token expiration, and revocation strategies when authentication is implemented.
- Do not invent custom cryptography or authentication protocols.
- Keep dependencies maintained and review security advisories.

Do not implement unnecessary authentication, databases, or endpoints just for appearance.

## 12. API and Database Rules

- Keep API routes, controllers, business logic, and database access appropriately separated.
- Validate request data before executing business operations.
- Return consistent HTTP status codes and response structures.
- Never expose internal database records without explicit field selection.
- Never return password hashes, private tokens, internal secrets, or unnecessary sensitive fields.
- Add appropriate database indexes for actual query patterns.
- Avoid unbounded database queries and unbounded list endpoints.
- Use pagination for collections where necessary.
- Set reasonable timeouts and handle failed external service requests.
- Avoid duplicate submissions and race conditions where relevant.
- Use transactions for operations that require atomicity.
- Keep database credentials out of frontend code.
- Use migrations or controlled schema changes when supported by the database.
- Never run destructive production migrations without a reviewed plan and appropriate backup strategy.

## 13. Frontend Security

- Never trust client-side validation as the only validation layer.
- Never place secrets or private business rules in client-side code.
- Avoid rendering untrusted HTML.
- Do not use `dangerouslySetInnerHTML` unless strictly necessary and properly sanitized.
- Prevent open redirects and unsafe URL handling.
- Use safe external links and appropriate `rel` attributes when opening new tabs.
- Avoid storing sensitive tokens in localStorage.
- Do not persist authentication credentials in browser storage without a documented, reviewed security design.
- Handle expired sessions and failed API requests safely.
- Do not expose private backend error messages.
- Restrict third-party scripts and external resources to what the application actually needs.
- Add a Content Security Policy compatible with the deployed application when feasible.
- Do not expose administrative endpoints or sensitive records through frontend routes.

## 14. Accessibility and Responsive Design

Every page must work on desktop, tablet, and mobile.

- Use semantic landmarks and a logical heading hierarchy.
- Provide accessible labels for inputs and buttons.
- Add descriptive alternative text to meaningful images.
- Ensure keyboard navigation works.
- Maintain visible focus indicators.
- Meet WCAG AA color-contrast targets where applicable.
- Never communicate status through color alone.
- Respect `prefers-reduced-motion`.
- Avoid flashing, aggressive motion, and scroll hijacking.
- Keep navigation usable with touch input.
- Ensure forms provide clear validation and error feedback.
- Use responsive images and prevent layout shifts.
- Test at narrow mobile widths as well as common desktop sizes.

Do not simply shrink the desktop layout to fit a phone. Adapt the composition intentionally.

## 15. Animation and Interaction Requirements

Use animation to improve the experience, not to compensate for weak design. Animations should feel intentional and noticeable, not invisible.

- **Intentional & noticeable:** Animations should feel intentional, deliberate, and noticeable, not invisible.
- **Scroll reveal & exit:** Projects and Tech Stack should reveal on scroll, animate while entering, and exit cleanly when leaving.
- **Crisp rendering:** Visible content must remain crisp—never stay blurred or compromised during or after animation.
- **Transform & opacity motion:** Use smooth transform/opacity-based motion, with staggered tile reveals where appropriate.
- **Accessibility:** Respect `prefers-reduced-motion`. Disable or simplify animations when requested by user preference.
- **Non-blocking:** Animations must not block scrolling, navigation, readability, or mobile usability.
- **Transitions first:** Prefer CSS transitions for simple interactions.
- **Library moderation:** Use an animation library only when it materially improves a specific interaction.
- **Lifecycle cleanup:** If GSAP or smooth-scrolling tools are used, keep them modular and initialize and clean them up correctly to prevent memory leaks and event-listener accumulation.
- **No competing systems:** Avoid unnecessary dependencies and multiple competing animation systems.
- **Performance:** Avoid animating large numbers of elements simultaneously; keep animations smooth on mid-range devices.
- **Heavy tech prohibited:** Do not introduce Three.js, WebGL, shaders, or other heavyweight visual systems unless explicitly approved.

## 16. Performance and SEO

The portfolio must load quickly and be discoverable by search engines.

- Optimize images and use modern formats where supported.
- Provide responsive image sizes.
- Lazy-load below-the-fold images where appropriate.
- Do not lazy-load the primary hero image if doing so harms the largest contentful paint.
- Avoid unnecessary JavaScript and dependencies.
- Split code where appropriate.
- Prevent avoidable re-renders.
- Avoid layout shifts and oversized media.
- Use descriptive page titles, meta descriptions, canonical URLs when applicable, and social-sharing metadata.
- Add a sitemap and robots configuration appropriate to the deployed site.
- Ensure the public portfolio can be indexed while private routes and sensitive endpoints remain protected.
- Add structured data only when accurate and appropriate.
- Do not claim performance scores that have not been measured.

## 17. Deployment Readiness

Every completed feature must be suitable for production, not merely for local demonstration.

Before declaring the project ready:
- Confirm the production build succeeds.
- Confirm dependencies and lockfiles are consistent.
- Confirm all routes work after direct navigation and refresh.
- Configure frontend routing fallbacks on the hosting platform when required.
- Configure production API URLs.
- Verify CORS and cookie settings for the deployed domains.
- Ensure secrets are configured through the deployment platform.
- Ensure `.env.example` files document all required configuration.
- Add appropriate health checks if a backend is deployed.
- Configure production error handling and useful operational logs.
- Ensure database migrations and initialization steps are documented.
- Verify the application does not depend on local filesystem state that disappears after deployment.
- Configure persistent storage for uploads when needed.
- Verify HTTPS, redirects, and production domain settings.
- Ensure the repository contains no credentials, private keys, or personal development files.
- Document build, test, start, and deployment commands.
- Test a clean installation from the lockfile.

Do not mark deployment as successful unless the relevant checks have actually passed.

## 18. Testing and Code Quality

- Write tests for important business logic, API behavior, validation, and security-sensitive functionality.
- Test loading, success, empty, error, and unauthorized states where applicable.
- Run the existing test suite and production build after meaningful changes.
- Use linting and formatting tools already configured in the project.
- Avoid suppressing lint errors without justification.
- Remove unused imports, dead code, debugging statements, and temporary placeholders.
- Handle rejected promises and asynchronous failures.
- Do not swallow errors silently.
- Use clear naming and consistent conventions.
- Avoid unnecessary dependencies, premature abstractions, and duplicated logic.
- Do not rewrite unrelated modules during a targeted fix.

Never claim that tests passed if they were not run.

## 19. Git and Repository Hygiene

- Maintain a useful `.gitignore`.
- Never commit `.env` files containing real credentials, build artifacts, dependency folders, local logs, or private development files.
- Keep lockfiles in version control.
- Use descriptive commit messages when making commits.
- Do not overwrite user changes or delete existing files without inspecting their purpose.
- Do not run destructive commands without explicit justification.
- Review changed files before completing a task.
- Keep documentation synchronized with meaningful architectural changes.

## 20. Mandatory Development Workflow

For every substantial task, follow this sequence:

1. Inspect the existing project structure, dependencies, configuration, and relevant source files.
2. Understand the requested behavior and identify security, design, and deployment implications.
3. Propose a concise implementation plan when the task is broad or changes architecture.
4. Reuse existing components, utilities, and conventions wherever appropriate.
5. Implement the smallest complete solution that meets the requirements.
6. Keep styling in external stylesheets.
7. Validate inputs, error states, responsive behavior, and accessibility.
8. Run applicable tests, linting, and production builds.
9. Inspect the changes for accidental regressions, exposed secrets, dead code, and incomplete configuration.
10. Report what changed, which checks passed, which checks failed, and any remaining deployment requirements.

If an important requirement is ambiguous, ask a focused question rather than inventing a consequential architecture decision.

Never replace a real implementation with mock functionality merely to make the interface look complete.

## 21. Engineering Requirements and Final Acceptance Criteria

### Engineering Requirements Checklist
- **External CSS/CSS Modules only:** No inline styles (`style={{ ... }}` or `style="..."`) and no CSS-in-JS.
- **Design Tokens:** Keep colors, typography, spacing, and transitions in reusable design tokens/classes.
- **Responsive composition:** Responsive desktop, tablet, and mobile composition; do not merely shrink desktop.
- **Accessibility & semantics:** Use semantic markup, keyboard-accessible controls, visible focus states, meaningful image alt text, and good contrast.
- **Secret security:** Do not expose secrets or real `.env` values.
- **Data separation:** Keep data separate from layout where practical.
- **Authentic content:** Avoid fake content, broken CTAs, unnecessary dependencies, and placeholder UI.
- **Production verification:** Run a production build after meaningful changes.

### Final Acceptance Criteria
A task is complete only when the applicable criteria below are satisfied:

- The implementation matches the established visual identity.
- The result looks intentionally designed rather than generically generated.
- No inline CSS has been introduced.
- Components and styles are reusable and maintainable.
- No unnecessary duplication or dependencies have been added.
- Responsive layouts and accessibility have been considered and tested.
- Sensitive credentials are not exposed.
- Backend inputs and protected operations are secured where applicable.
- Errors are handled safely.
- Relevant tests and production builds have been run.
- Deployment configuration and environment variables are documented.
- No fake content, broken links, unfinished placeholders, or unimplemented controls are presented as complete features.

**Final principle:** Build a real, polished, secure, maintainable developer portfolio. Do not optimize for the number of files written or the speed at which a visual demo appears. Optimize for the quality of the finished product.
