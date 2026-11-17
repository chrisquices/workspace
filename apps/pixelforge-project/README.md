<br />
<div align="center">
    <img src="./resources/img/pixel.png" alt="Pixel logo" height="100">
</div>

<h1 align="center">Pixel — Pixelforge Assessment</h1>

<p align="center">
    Image generation with credit balances, usage reports, and reliable webhook processing.<br />
    <br />
    <a href="https://workspace-production-naec3k.laravel.cloud/">Try the live demo</a>
    <br /><br />
    <a href="https://laravel.com"><img height="32" src="https://img.shields.io/badge/Laravel-FF2D20?style=for-the-badge&logo=laravel&logoColor=white" alt="Laravel Badge" /></a>
    <a href="https://www.typescriptlang.org/"><img height="32" src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript Badge" /></a>
    <a href="https://vuejs.org/"><img height="32" src="https://img.shields.io/badge/Vue.js-4FC08D?style=for-the-badge&logo=vuedotjs&logoColor=white" alt="VueJS Badge" /></a>
    <a href="https://inertiajs.com/"><img height="32" src="https://img.shields.io/badge/Inertia.js-9553E9?style=for-the-badge&logo=inertia&logoColor=white" alt="InertiaJS Badge" /></a>
    <a href="https://tailwindcss.com/"><img height="32" src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS Badge" /></a>
</p>

---

## Prerequisites

- **PHP** 8.5.12+ and **Composer**
- **Node.js** 26 and **npm** 11
- **PostgreSQL**
- A **Pixelforge API key and webhook secret**
- The repository’s `shared/` directory alongside `apps/`

---

## Installation

From `apps/pixelforge-project`, on a fresh checkout:

1. **Install dependencies and configure the application key**

   ```sh
   composer install
   npm --prefix ../../shared ci
   ln -s ../../shared/node_modules node_modules
   cp .env.example .env
   php artisan key:generate
   ```

2. **Configure `.env`**

   Set PostgreSQL credentials, an HTTPS `APP_URL`, `PIXELFORGE_API_KEY`, and `PIXELFORGE_WEBHOOK_SECRET`.

3. **Prepare the database and start development**

   ```sh
   php artisan migrate --seed
   php artisan storage:link
   composer run dev
   ```

---

## Usage

Generate images from prompts and reference images, with estimated and final costs. Buy simulated credits to fund requests; no real payments are processed. Charges include a 25% markup on provider costs.

The `/usage` report shows daily credit spend, provider costs, and profit per user. It is available to signed-in users without a separate operator role.

### Demo Credentials

| Account | Email | Password |
| --- | --- | --- |
| User | user@email.com | password |

The account is created by the database seeder and can access the usage report.

Configure Pixelforge to send webhooks to `POST /webhooks/pixelforge` on a publicly reachable app URL. The dev command starts the queue worker and scheduler; deployment needs both running separately. Build assets with `npm run build`.

The scheduler runs `generations:sync` every minute to recover existing generations. Unknown provider records are skipped when no local generation matches their provider ID or submission UUID.

---

## Demo Shortcuts

- **Shared report access.** Any signed-in user can view all users’ usage. Operator-only access was deliberately omitted to make assessment easier.
- **Demo login.** Seeded credentials are public, and the login form prefills the user account even in production. This deployment is intended for evaluation.
- **Simple billing.** As requested by the assessment, purchases are simulated: each click adds $5 without a payment provider. The pricing markup is fixed at 25% in configuration.
- **Manual reconciliation.** The report uses locally recorded provider costs, grouped by UTC completion day. Comparing them with Pixelforge’s `GET /v1/usage` is a manual check; there is no reconciliation dashboard or automatic discrepancy resolution.

---

## Tests

Create a dedicated PostgreSQL database named `pixelforge_testing`, using the connection credentials in `.env`, then run `composer test`. The suite rebuilds that test database, refuses other database names, and fakes Pixelforge requests. The concurrency case runs two separate PHP processes.

## Screenshots

![Screenshot 1](resources/img/screenshot-1.jpg)

![Screenshot 2](resources/img/screenshot-2.jpg)

![Screenshot 3](resources/img/screenshot-3.jpg)

![Screenshot 4](resources/img/screenshot-4.jpg)

![Screenshot 5](resources/img/screenshot-5.jpg)
