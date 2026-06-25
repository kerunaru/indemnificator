# Calculadora de indemnización por despido · Severance pay calculator

A bilingual (Spanish / English) web tool that estimates an employee's statutory
severance (**indemnización por despido**) when an employment relationship ends in
Spain, under the **Estatuto de los Trabajadores**.

It is a self-contained single-page app: no backend, no data leaves the browser.

> **Aviso legal / Legal disclaimer.** This tool provides an **informational estimate
> only and is NOT legal advice**. It calculates **only the indemnización**. It does
> **NOT** include the *finiquito* (outstanding salary, accrued-but-unused holidays,
> the prorated part of *pagas extra*). For your specific case, consult a professional.

---

## What it does

**Inputs**

- Employment start date.
- Termination / dismissal date (defaults to today).
- Salary: either a **gross annual salary**, or a **gross monthly salary + number of
  payments per year (12 or 14)**, from which the annual figure is derived.
- Termination type: *Despido improcedente*, *Despido objetivo (procedente)*,
  *Despido disciplinario (procedente)*, or *Fin de contrato temporal*.
- **Days per year worked (optional):** the statutory rate for each applicable period
  is shown as a placeholder and applied by default. You can override it — e.g. when a
  collective agreement or court ruling sets a different amount. *Improcedente* exposes
  both rates independently (pre- and post-2012). Leaving a field blank uses the law;
  the caps still apply to whatever rate is used.
- **Accumulated-days limit (optional):** the statutory cap for each applicable type is
  likewise shown as a placeholder and applied by default — the **720 / 1260-day** caps
  for *improcedente* and the **360-day** cap for *objetivo*. You can override any of
  them (e.g. to model a different ceiling); blank uses the law. When a custom cap drives
  the result, the breakdown shows the actual limit and flags it as custom.

**Output**

- The estimated indemnización in EUR, formatted `es-ES`.
- A breakdown: daily salary used, length of service (years/months), days-per-year
  applied, raw vs. capped days, which caps kicked in, and the legal rule used.
- A prominent legal disclaimer.

## Calculation rules

All logic lives in a pure, unit-tested module: [`src/lib/severance.ts`](src/lib/severance.ts).

- **Base daily salary** = `grossAnnualSalary / 365`.
- **Length of service** is computed in whole months between the two dates; per Spanish
  convention any *started* month counts as a full month. The formulas use a fractional
  years value (`wholeYears + trailingMonths / 12`).

| Termination type | Rule | Cap |
| --- | --- | --- |
| **Despido improcedente** | 45 days/year for service **before 2012-02-12** + 33 days/year **from 2012-02-12** (dual calc, RDL 3/2012) | Combined total capped at **720 days**. If the pre-2012 portion alone exceeds 720, that figure is the maximum (post-2012 not added), with an absolute ceiling of **1260 days**. |
| **Despido objetivo (procedente)** | 20 days/year | **360 days** (12 mensualidades) |
| **Despido disciplinario (procedente)** | €0 | — (if later ruled improcedente, the 33/45 calc applies) |
| **Fin de contrato temporal** | 12 days/year | none |

Indemnización = `dailySalary × cappedDays`.

Both the **days-per-year rates** and the **accumulated-days caps** above are the
statutory defaults but can be individually overridden from the form; the engine accepts
`daysPerYearOverrides` and `dayCapOverrides` and falls back to the legal value for any
field left blank or invalid.

## Tech stack

- **React 19** + **TypeScript** (strict), scaffolded with **Vite**.
- **Tailwind CSS v4** (`@tailwindcss/vite`), design tokens defined in
  [`src/index.css`](src/index.css).
- **Vitest** + **Testing Library** for unit and component tests.
- Lightweight in-house **i18n** dictionary (ES/EN) — see
  [`src/i18n/translations.ts`](src/i18n/translations.ts). No heavy i18n library.

## Getting started

### Prerequisites

- **Node.js 20.19+ (or 22+)** and **npm** — required by Vite 8.
- Optional: **Docker** (with Compose v2) if you prefer the containerized boot.

### Run locally (development)

```bash
npm install
npm run dev        # start the dev server → http://localhost:5173
```

Open the printed URL; the app hot-reloads as you edit.

### Other scripts

```bash
npm run build      # type-check (tsc -b) + production build to dist/
npm run preview    # preview the production build locally
npm test           # run the test suite once (vitest run)
npm run test:watch # run tests in watch mode
npm run lint       # oxlint
```

### Run with Docker (production-style)

The repo ships a multi-stage [`Dockerfile`](Dockerfile) (Node build stage → **nginx**
serving the static bundle, with an SPA history-API fallback) and a
[`compose.yml`](compose.yml):

```bash
docker compose up --build   # build the image and serve → http://localhost:8080
docker compose down         # stop and remove the container
```

This serves an optimized, pre-built static bundle (no Node or source in the runtime
image) on host port **8080**.

## Project structure

```
src/
  lib/
    severance.ts              # pure calculation engine (no UI, no i18n)
    severance.test.ts         # engine unit tests (with hand-checked cases)
    format.ts                 # EUR/number formatting + date parsing helpers
    useSeveranceCalculation.ts# derives validation + result from form state
  i18n/
    translations.ts           # ES/EN string dictionary (typed)
    i18n-context.ts           # context object + useI18n hook
    I18nContext.tsx           # I18nProvider component
  components/
    Calculator.tsx            # stateful container (owns the form state)
    SeveranceForm.tsx         # presentational form
    ResultPanel.tsx           # result + breakdown
    LanguageToggle.tsx        # ES/EN switch
    Disclaimer.tsx            # legal disclaimer banner
  App.tsx                     # app shell / layout
  App.test.tsx                # integration tests
```

## Notes on legal assumptions

These were applied so they can be reviewed by someone with labour-law expertise:

- Daily salary uses a fixed **365-day** divisor (annual salary ÷ 365), regardless of
  leap years.
- The pre/post-2012 split for *improcedente* is done **proportionally to the calendar
  time** on each side of 2012-02-12, then mapped onto the fractional-years figure.
- *Fin de contrato* applies a flat **12 days/year**; the tool does not model the older
  8-day rate, the historical phase-in, or contracts that are exempt (interinidad,
  formativos). This is surfaced as a note in the UI.
- Only the **indemnización** is computed — never the *finiquito*.
