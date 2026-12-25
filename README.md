# IHI CBT (Computer Based Training)

Development version of the IHI CBT prototype (`prototype/`), rebuilt as a
multi-user application:

| Layer | Technology | Folder |
|---|---|---|
| Presentation | Angular 22 (standalone components, signals), Bootstrap 5.3 | `frontend/` |
| 3D rendering | Three.js 0.187 · GLTFLoader · DRACOLoader · OrbitControls | `frontend/src/app/three/` |
| Service / API | ASP.NET Core Web API (.NET 10, C#), REST/JSON, Swagger/OpenAPI | `backend/` |
| Persistence | Oracle Database · ODP.NET Core · EF Core (Oracle provider) · PL/SQL | `database/`, `backend/src/Ihi.Cbt.Infrastructure` |
| Binary storage | Windows shared folder, partitioned by training id | configured in `Storage:RootPath` |
| Hosting | Microsoft IIS (API site + SPA site) | `web.config` in both projects |

## How the prototype maps to this solution

| Prototype ("Architecture at a glance") | Development version |
|---|---|
| Angular shell + `training-library.runtime.js` | Angular feature components: `login`, `library`, `viewer`, `manage`, `master-data` |
| Three.js scene built in the runtime script | `ModelViewerEngine` (framework-free) hosted by the `ModelStage` component |
| Procedural fan model | `placeholder-fan-model.ts`, shown until a GLB is uploaded |
| Topic JSON files | Oracle tables `CBT_TRAINING`, `CBT_TRAINING_STEP`, `CBT_STEP_ATTACHMENT`, … |
| Browser `localStorage` catalogue | Oracle, behind the API. The browser keeps only UI preferences (language, layout) |
| GLB upload/streaming endpoints | `PUT /api/trainings/{id}/model`, `POST /api/trainings/{id}/assets`, `GET /api/assets/{id}/content` (range requests, immutable caching) |
| Demo role switcher | JWT sign-in with the roles **Engineer**, **Manager** and **Admin** |

### Roles

* **Engineer**: opens enabled, published trainings and records completion on the last step of a mode.
* **Manager**: edits step content (description, location, procedure, attachments) and previews the learner view. Engine model and version are not shown to managers; they are administrator details.
* **Admin (Cyient)**: everything a Manager can do. Also creates trainings, adds and disables steps, sets the part, annotation and 3D node, uploads GLB models and card images, enables and publishes trainings, and maintains master data.

Every content save starts a new training version (PL/SQL `CBT_TRAINING_PKG.bump_version`).
Publishing requires enabled steps in both Assembly and Disassembly (`publish_training`).

## Repository layout

```
database/   Oracle DDL, views, PL/SQL package, seed data, install/uninstall scripts
backend/    Ihi.Cbt.sln: Domain · Application · Infrastructure · Api · Tests
frontend/   Angular 22 workspace (ihi-cbt-web)
prototype/  Original single-file prototypes (reference only)
assets/     Original image assets supplied with the prototype
```

## Prerequisites

* Oracle Database 19c or later (21c/23ai Free works for development)
* .NET SDK 10.0
* Node.js **24.15 or later** (required by Angular CLI 22; see `frontend/.nvmrc`)
* For deployment: IIS 10 with the **ASP.NET Core Hosting Bundle (.NET 10)** and the **URL Rewrite** module

## 1. Database

The SQL scripts are the source of truth for the schema; EF Core only maps to it (no migrations).

```sql
-- as a DBA: create the schema owner (example)
CREATE USER CBT_OWNER IDENTIFIED BY "<password>" QUOTA UNLIMITED ON USERS;
GRANT CREATE SESSION, CREATE TABLE, CREATE VIEW, CREATE PROCEDURE, CREATE SEQUENCE TO CBT_OWNER;
```

Connect as `CBT_OWNER` with a UTF-8 client (the seed contains Japanese-safe text), then run:

```
cd database
sql CBT_OWNER@//localhost:1521/FREEPDB1 @install.sql     -- SQLcl or SQL*Plus
```

`install.sql` creates the tables, the `CBT_TRAINING_SUMMARY_V` view and the `CBT_TRAINING_PKG`
package. It then seeds the master data (engine 1100G, the Fan Module family and its 14 parts)
and the published "Fan Module" training (14 steps in each mode). `uninstall.sql` removes
everything.

Existing databases are upgraded with the scripts in `04_upgrade`, in name order. Each one can be
run more than once; for example `2026_12_password_reset.sql` adds `CBT_USER.EMAIL` and the
`CBT_PASSWORD_RESET` table.

In production, run the API under a separate least-privilege account (`CBT_APP`) that has
`SELECT/INSERT/UPDATE/DELETE` on the tables and `EXECUTE` on the package, and point the API's
connection string at it.

## 2. API (backend)

Configuration (`backend/src/Ihi.Cbt.Api/appsettings.json`):

| Key | Purpose |
|---|---|
| `ConnectionStrings:CbtDatabase` | ODP.NET connection string |
| `Storage:RootPath` | Root of the shared folder, e.g. `\\fileserver\IHI-CBT\assets` |
| `Storage:Max*SizeMb` | Upload limits for models, documents and images |
| `Jwt:SigningKey` | At least 32 random bytes (Base64). **Never commit it.** |
| `Cors:AllowedOrigins` | SPA origin(s) when the SPA is on another host name |
| `Swagger:Enabled` | Shows Swagger UI outside Development |
| `PasswordReset:ResetPageUrl` | Absolute URL of the SPA's `/reset-password` page, used in the e-mail link |
| `PasswordReset:TokenLifetimeMinutes` | How long a reset link works (default 30, allowed 5–1440) |
| `PasswordReset:MinimumIntervalSeconds` | Repeat requests for one user within this time send no new e-mail (default 60) |
| `Email:From`, `Email:Host`, `Email:Port`, `Email:EnableSsl` | SMTP relay for outgoing mail |
| `Email:UserName`, `Email:Password` | SMTP credentials, if the relay needs them. **Never commit the password.** |
| `Email:PickupDirectory` | Development only: write `.eml` files to this folder instead of sending |

Keep secrets out of the files. Use user secrets in development and environment variables or the
IIS configuration in production:

```
cd backend/src/Ihi.Cbt.Api
dotnet user-secrets set "ConnectionStrings:CbtDatabase" "User Id=CBT_OWNER;Password=...;Data Source=//localhost:1521/FREEPDB1"
dotnet run                         # http://localhost:5080, Swagger at /swagger
```

In Development the API creates three demo users at start-up (`appsettings.Development.json`,
password `demo1234`): `haruto.tanaka@engineer`, `kenji.mori@manager`, `cyient.admin@admin`.
Demo users are never created in other environments.

### Forgot password

Users reset their own password from **Forgot password?** on the sign-in page:

1. They enter their user ID. `POST /api/auth/forgot-password` always answers `202 Accepted`,
   whether or not the account exists, so the page cannot be used to find valid user IDs.
2. If the account is enabled and has an e-mail address (`CBT_USER.EMAIL`), the API e-mails a
   link to `ResetPageUrl?token=…` in the user's UI language (English or Japanese).
3. The link opens `/reset-password`. The page checks the token
   (`POST /api/auth/reset-password/check`), removes it from the address bar and asks for the new
   password twice, showing the password rules as the user types.
4. `POST /api/auth/reset-password` sets the password and takes the user back to sign-in with a
   confirmation message.

How it is protected:

* The token is 32 random bytes. Only its SHA-256 hash is stored (`CBT_PASSWORD_RESET`), so a copy
  of the database does not give working links.
* A link works once and expires after `TokenLifetimeMinutes`. Asking for a new link, or changing
  the password, cancels the user's older links.
* Password rules (the API enforces them; the page only previews them): 8–128 characters, at
  least one letter and one number, and not containing the user ID.
* Rate limits per client IP: 10 sign-in attempts per minute, and 10 password-reset calls per
  15 minutes. Callers over the limit get `429 Too Many Requests`.
* If the mail server fails, the error is logged and the user still sees the generic answer.

Users without an e-mail address cannot reset their own password; an administrator sets the
address in `CBT_USER.EMAIL` or resets the password for them.

In Development, mail is not sent: each message is written as an `.eml` file to the `mail/`
folder in the repository root (`Email:PickupDirectory`). Open it with any mail client to follow
the link. The demo users have `@example.com` addresses.

Tests: `dotnet test backend/Ihi.Cbt.sln`.

## 3. Front end

```
cd frontend
npm install
npm start                          # http://localhost:4200, /api is proxied to http://localhost:5080
npm test                           # Vitest unit tests
npm run build                      # production build in dist/ihi-cbt-web/browser
```

The API address is read at runtime from `public/config/app-config.json`
(`apiBaseUrl`, default `/api`). The same build can therefore be deployed to every environment.

The Draco decoder (`draco_decoder.wasm` etc.) is copied from
`three/examples/jsm/libs/draco/gltf` to `/draco/` during the build. GLB files may be Draco- or
Meshopt-compressed.

### UI framework: Bootstrap

Every page is built with Bootstrap 5.3: the grid (`row` / `col-*` / `row-cols-*`) and components
(`card`, `btn`, `form-control` / `form-select` / `input-group`, `nav-tabs` / `nav-pills`,
`list-group`, `table`, `badge`, `modal`, `offcanvas`, `dropdown-menu`, `toast`, `progress`,
`alert`, `spinner-border`), plus utility classes. The IHI look comes from Bootstrap's Sass
variables in `src/styles/_vendor-bootstrap.scss`: palette, fonts, radii and component sizes, plus
the extra theme colours `navy` and `teal`, which provide `btn-navy`, `bg-teal` and similar.
So `btn-primary`, `card` and the other classes render on-brand without overrides.

* Only Bootstrap's CSS is loaded. Modals, the drawer (offcanvas), dropdowns and toasts are
  Angular components that render Bootstrap markup and own their open state, so
  `bootstrap.bundle.js` is not needed.
* Choice lists use `cbt-dropdown-select` (`shared/components/dropdown-select`) instead of a
  native `<select>`: a Bootstrap `dropdown-toggle` with a scrolling `dropdown-menu`, keyboard
  support (arrows, Home / End, Enter, Escape), an optional search box (`searchable`), and both
  `formControlName` and `[(value)]` binding.
* The **Edit Content** drawer follows the prototype. It shows the mode badge and part name,
  then either the description and location (Part Identification) or one step-by-step
  document (Assembly / Disassembly). The document's rich-text toolbar has undo/redo, inline
  styles, lists, alignment, indentation, format, size, colour and highlight, inline images
  (up to 1.5 MB), tables, links and an HTML source view. Below that are the attachments, with
  editable titles, **Add Document** and drag and drop. Pasted and hand-edited HTML is cleaned
  on the client (`shared/utils/rich-html.ts`), and the API sanitises it again on save.
* `src/styles/_components.scss` keeps only what Bootstrap has no class for: the CSS tooltip,
  the icon-button size, the number badge, option cards, the procedure step blocks and the 3D
  hotspot label. Component stylesheets hold layout that Bootstrap cannot express, such as the
  3D stage overlays, the navigation rail and the mode band's pointer.
* The application has a single light theme; Bootstrap's dark mode is turned off
  (`$enable-dark-mode: false`).

### Accessibility: text size

The **Text Size** button in the navigation rail (above the language button) offers Small (90%),
Default, Large (115%) and Extra Large (130%), plus A− / A+ steps. The choice sets
`--cbt-text-scale` on `<html>`, which multiplies the root font size. Every size in the UI is in
`rem`, so text, controls and spacing grow together on top of the automatic 4K / 8K steps. The
setting is remembered in the browser (`localStorage`) and applied before the first page renders
(`core/ui/text-size.service.ts`).

### Responsive and large-screen support

Bootstrap's breakpoints are extended with `xxxl` (≥1920px), `qhd` (≥2560px), `uhd` (≥3840px)
and `fuhd` (≥7680px, 8K). All component sizes are in `rem`, and the root font size steps up at
those breakpoints, so the whole UI scales on 22"+ monitors, 4K and 8K displays. On phones the
navigation rail becomes a bottom bar and the viewer stacks vertically. The 3D renderer caps the
pixel ratio at 2 to stay fast on high-density screens.

## 4. 3D models

* Upload one GLB per training (Admin: **Manage → Edit Training Description → 3D Model**). A step may
  also have its own GLB when it needs a different model.
* Each step finds its part in the model by **3D Node Name**, which defaults to the part name.
  Matching ignores case, spaces, punctuation and Blender's `.001` suffixes, so the part
  "Fan Blade" finds a node named `Fan_Blade`.
* Steps of the **Assembly** mode define the assembly order. It decides which parts are already
  fitted (assembly) or removed (disassembly) at each step, and how the exploded view is spaced.
  Parts move along the model's X axis.
* Until a GLB is uploaded the viewer shows the procedural fan model from the prototype. Its nodes
  are named after the seeded parts.
* **Section View** (all modes) cuts the model along its centre line with a Three.js clipping plane
  that faces the camera, so the half nearest the viewer is removed. Cut faces of closed, opaque
  meshes are filled in a section colour. See-through or double-sided shells are only clipped, so
  for clean section faces export solid parts as closed meshes.
* **Assemble To Engine** is offered on the last Assembly step. The core engine (booster through
  exhaust) fades in behind the module, and the module slides onto it along the assembly axis.
  **Replay** plays this again; **Back To Module** or any step change returns to the module.
  The engine is generated from the module's size, so it works for any module GLB. To use a real
  engine model, load it in `ModelViewerEngine.createEngineView()` in place of `buildEngineContext()`.

## 5. IIS deployment

Use two IIS sites (or one site plus an application for the API):

**API**
1. `dotnet publish backend/src/Ihi.Cbt.Api -c Release -o <publish folder>`
2. Create the site/application. Set its app pool to **No Managed Code**, with a dedicated identity
   (e.g. `IIS AppPool\IhiCbtApi` or a domain service account).
3. Set `ASPNETCORE_ENVIRONMENT`, the connection string and `Jwt__SigningKey` as environment
   variables. The included `web.config` sets the upload limit to 600 MB.
4. Shared folder: give the app-pool identity **Modify** rights on both the share and the NTFS
   folder behind `Storage:RootPath`. Files are stored as `trainings/{trainingId}/{kind}s/{guid}.ext`.
5. Set `PasswordReset:ResetPageUrl` to the SPA's public `/reset-password` address, and the
   `Email` settings to your SMTP relay (`Email__Password` as an environment variable).
6. Check `GET /api/health`: it reports the state of Oracle and of the shared folder.

**SPA**
1. Copy `frontend/dist/ihi-cbt-web/browser` to the site folder. Its `web.config` rewrites deep
   links to `index.html` (requires URL Rewrite) and adds MIME types for `.wasm` and `.glb`.
2. Edit `config/app-config.json` so `apiBaseUrl` points at the API. If the API is on another
   host name, add the SPA's origin to `Cors:AllowedOrigins`.
3. If the SPA is hosted under a virtual directory, build with `--base-href /<path>/`.

Use HTTPS for both sites.

## Notes and next steps

* The prototype's dummy sample cards and "Reset Demo" were not ported; all content now comes from
  the database.
* Files uploaded but never saved with a step (for example, when the editor is cancelled) remain on
  the share. A clean-up job for unreferenced `CBT_ASSET` rows is a future task.
* JWT sign-in uses local accounts (`CBT_USER`). Windows Authentication or Entra ID can replace it
  by changing only the authentication setup in the API and `AuthService` in the front end.
* Training content (titles, procedures) is entered per language by users. Only the UI is
  translated (English / Japanese).
