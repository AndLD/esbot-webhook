# AGENTS.md

Instructions for AI coding agents working in **esbot-webhook**. For the API, setup and env variables, see [README.md](README.md).

## Project context

esbot-webhook is one of three repositories that form a single system:

- [esbot](https://github.com/AndLD/esbot) ([AGENTS.md](https://github.com/AndLD/esbot/blob/main/AGENTS.md)): main repository. Scraper and event processing pipeline, which writes the `events` collection.
- **esbot-webhook** (this one): public HTTP gateway between SmartSender and the `events` collection.
- [proxy-server](https://github.com/AndLD/proxy-server) ([AGENTS.md](https://github.com/AndLD/proxy-server/blob/main/AGENTS.md)): used only by esbot. This service never calls it.

The architecture diagram is in the [esbot README](https://github.com/AndLD/esbot#architecture).

## Commands

```bash
npm ci              # install
npx tsc --noEmit    # type check, the main safety check
npm test            # Jest
```

- **Two `calculateDateRange` tests fail on `main`** (checked in December 2026). They expect `DD/MM/YYYY`, while the code uses `MM/DD/YYYY` on purpose. Do not change the code to make them pass.
- Jest also picks up compiled tests from `ts-built/` if that folder exists. To skip them, run `npx jest --testPathIgnorePatterns ts-built node_modules`.
- A real `POST /api/webhook` sends messages to a real person. Do not call it with a real `contactId` to check a change.

## Code map

| Path | Purpose |
| --- | --- |
| `index.ts` | Entry point and shutdown |
| `setup/index.ts` | Loads env, connects to MongoDB, starts servers |
| `setup/app.ts` | Express middleware: HTTPS redirect, helmet, CORS, logging, static files |
| `setup/routers.ts` | Routes |
| `controllers/events.ts` | Search request handler and link redirect |
| `services/events.ts` | Search query, and converting events to messages |
| `services/smartsender.ts` | SmartSender API: send messages, find the user's platform |
| `services/image.ts` | Temporary event images in `static/images/` |
| `services/db.ts` | MongoDB helpers |
| `services/ngrok.ts` | Tunnel. `init` is commented out in `setup/index.ts` |
| `utils/utils.ts` | Tags, date ranges, message templates, downloads |
| `utils/interfaces/events.ts` | Event document types |

## Request flow

1. `postEventsToSmartSender` checks the body, turns `category` into tags with `Utils.escapeTags`, and turns `startDate` into a UTC range with `Utils.calculateDateRange`.
2. `eventService.getEvents` runs the query, 10 events per page.
3. The HTTP response is sent right away. Messages are sent later from a `setTimeout`, so errors there appear only in logs.
4. The message format depends on the user's platform: HTML for Telegram and Skype, Markdown for the rest.
5. For each event a picture is sent, then the text, with a 1 second pause between events.

## Contracts with esbot

There is no shared package, so these are kept in sync by hand. Check esbot whenever you change one of them:

| Contract | Here | In esbot |
| --- | --- | --- |
| Event document and status enums | `utils/interfaces/events.ts` | The same file. Keep them identical |
| Tag format | `Utils.escapeTags` | `Utils.escapeTags`. If they differ, search finds nothing |
| Message templates | `Utils.fillMessageTemplate` | `Utils.buildMessage` fills `event.messageBuild` with `{{WEBHOOKBASEURL}}`, `{{EVENTID}}`, `{{CONTACTID}}` |
| Redirect links | `handleRedirect` and `Utils.fromBase64Url` | `Utils.getRedirectUrlTemplate` |
| Websites, cities, formats | `utils/constants.ts` | `utils/constants.ts` |

The request body of `/api/webhook` is a contract with the SmartSender bot, which is configured outside this repository. `startDate` and `category` values come from its buttons, so do not rename them.

## Conventions

- TypeScript, strict mode, CommonJS. Prettier: 4 spaces, no semicolons, single quotes, no trailing commas, width 100.
- A service is a module that exports one object, for example `export const eventService = { ... }`.
- Routes go to `setup/routers.ts`, request handling to `controllers/`, logic to `services/`.
- Log with `getLogger('<folder>/<file>')`. `services/smartsender.ts` still uses `console.error`.
- This service only reads `events`. Changes to event data belong in esbot.

## Pitfalls

- `HOST` is required. Without it `/api/webhook` responds with 500. The comment about ngrok in `example.env` is out of date.
- `STATIC_DIR` in `utils/constants.ts` depends on `NODE_ENV`, because compiled files are one folder deeper. `express.static('static')` depends on the working directory instead, so start the app from the project root.
- `npm run build` looks for certificates in `src/cert/`, which does not exist. With SSL on, copy `cert/` to `ts-built/cert/`.
- `file-type` is an ES module. It is loaded with `load-esm`, not with a normal import.
- Images are named by event ID and deleted after sending. Two users who get the same event at the same time share one file.
- If `city` and `country` are sent without `timezone`, date ranges use the server's time zone.

## Safety

- This repository is public. Never commit `.env.*`, `cert/`, `static/` or `logs/`. All of them are in `.gitignore`.
- The service is open to the internet. Treat every body field and query parameter as untrusted.
- When you add an env variable, add it to `example.env` and to the table in `README.md`.
