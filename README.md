# esbot-webhook

The public gateway of an event search project for Los Angeles. It receives search requests from [SmartSender](https://smartsender.com), finds matching events in MongoDB, and sends them to the user's chat through the SmartSender API. It also handles clicks on links in those messages.

The project has three repositories:

| Repository | Role |
| --- | --- |
| [esbot](https://github.com/AndLD/esbot) | Main repository. Scrapes and processes events, stores them in MongoDB |
| **esbot-webhook** (this one) | Answers search requests and redirects link clicks |
| [proxy-server](https://github.com/AndLD/proxy-server) | Sends scraper requests from another machine |

See the [architecture diagram](https://github.com/AndLD/esbot#architecture) in the main repository. This service is the "Public Gateway" block.

## How search works

1. A user picks a date and a category in the Telegram bot. SmartSender sends them to `POST /api/webhook`.
2. The service looks for events in the shared `events` collection. An event must match the date, city and tags, have a prepared message, and have `status`, `duplicationStatus` and `imageValidationStatus` all set to `READY`.
3. It responds with one page of up to 10 events, sorted by rating, then by start date.
4. A second later it starts sending each event to the user as a picture and a text message. Images are downloaded to `static/images/`, served from there, and deleted after sending.

Events and message texts are prepared by [esbot](https://github.com/AndLD/esbot). This service only reads them.

## API

### `POST /api/webhook`

| Field | Required | Description |
| --- | --- | --- |
| `startDate` | Yes | `Today`, `Nearest Week`, `Nearest Weekends`, or a date as `MM/DD/YYYY` |
| `category` | Yes | Category and subcategory separated by ` - `, for example `Concerts - Rock` |
| `contactId` | Yes | SmartSender contact who gets the messages |
| `city`, `country` | No | If either is missing, `Los Angeles`, `United States` is used |
| `timezone` | No | For example `America/Los_Angeles`. Send it together with `city` and `country` |
| `page` | No | Page number, starting from 1 |

Example body:

```json
{
    "startDate": "Nearest Weekends",
    "category": "Concerts - Rock",
    "contactId": "12345",
    "page": 1
}
```

The response is `{ "events": [...], "page": 1, "totalPages": 3 }`. Missing or invalid fields give status 400.

### `GET /event`

Every link in a message leads here. The request is written to the log and the user is redirected to the original page.

| Parameter | Description |
| --- | --- |
| `originalUrl` | Required. Target URL in base64url |
| `urlType` | `event`, `tickets`, `venue` or `lineup-item` |
| `eventId` | Event ID in MongoDB |
| `contactId` | SmartSender contact who clicked |

### `GET /images/<file>`

Event images, available while messages are being sent.

## Getting started

You need Node.js 20 or newer, a MongoDB filled by [esbot](https://github.com/AndLD/esbot), and a SmartSender API key.

1. Install dependencies:

   ```bash
   npm ci
   ```

2. Copy `example.env` to `.env.development` and fill it in. The app loads `.env.<NODE_ENV>`, and `NODE_ENV` defaults to `development`.

3. Start the app:

   ```bash
   npm run dev
   ```

SmartSender must be able to open `HOST` from the internet to load images. For local work, run a tunnel to `HTTP_PORT` and put its URL in `HOST`.

## Environment variables

| Variable | Description |
| --- | --- |
| `SMARTSENDER_API_KEY` | Required |
| `MONGO_DB_URI` | Default `mongodb://localhost:27017` |
| `MONGO_DB_NAME` | Must be the same as in esbot |
| `HOST` | Required. Public URL of this service, without a trailing slash. Used for links and images |
| `HTTP_PORT` | Default `80` |
| `HTTPS_PORT` | Default `443`. Used only with SSL |
| `SSL_ENABLED` | `true` starts an HTTPS server and redirects HTTP to it |
| `WHITELIST_URLS` | Origins allowed by CORS. If not set, all origins are allowed |
| `NGROK_AUTH_TOKEN`, `NGROK_SUBDOMAIN` | Not used now: the built-in ngrok start is turned off in the code |

## npm scripts

| Script | What it does |
| --- | --- |
| `npm run dev`, `npm run staging` | Run from TypeScript with nodemon |
| `npm run build` | Compile to `ts-built/` |
| `npm run prod` | Run the compiled app. Set `NODE_ENV` yourself |
| `npm run pm2`, `npm run pm2-staging` | Run the compiled app with pm2 and the matching `NODE_ENV` |
| `npm test` | Run Jest |
| `npm run logs` | Follow the newest log file (needs `ccze`) |

## HTTPS

Set `SSL_ENABLED=true` and create a self-signed certificate for your IP:

```bash
./generate_cert.sh 203.0.113.10
```

The script writes `key.pem` and `cert.pem` to `cert/`. The build does not copy them, so for the compiled app copy the folder to `ts-built/cert/` after `npm run build`.

## For contributors

See [AGENTS.md](AGENTS.md) for the code structure, conventions and known pitfalls. It is written for AI coding agents, but it helps people too.
