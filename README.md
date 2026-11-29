# Crypto Signal Bot — Backend

Backend for a **Telegram Mini App that sells crypto trading signals**. Admins publish long/short
signals with entry, take-profit and stop-loss levels; subscribers receive them in Telegram, follow
live prices, and pay for subscriptions in TON.

The Mini App frontend is [`crypto-signal-bot`](https://github.com/aligulmaliyev/crypto-signal-bot).

## Features

- **Telegram authentication** – users sign in with Telegram Mini App init data (verified with the
  bot token); the API issues a JWT.
- **Signals** – `LONG`/`SHORT` signals with entry, take-profit and stop-loss levels, a status
  lifecycle (active, take-profit hit, stopped, closed) and trade results (win, loss, breakeven).
- **Live prices** – a scheduled job fetches prices from the Binance public API and pushes signal
  updates to clients over WebSockets (Socket.IO).
- **Subscriptions** – `FREE`, `BASIC`, `PRO` and `VIP` tiers that decide which signals a user sees.
- **TON payments** – payment links to the merchant wallet, on-chain payment verification through
  toncenter, refunds, and scheduled auto-renewal.
- **Telegram notifications** – the bot notifies users and admins about signals and payments.
- **Admin API** – dashboard statistics, user management, and creating, updating and closing signals.
  Admins are identified by their Telegram user ID.
- **API docs** – Swagger UI at `/api/docs`.

## Tech stack

- [NestJS 11](https://nestjs.com/), TypeScript
- PostgreSQL with [TypeORM](https://typeorm.io/)
- Passport JWT, `@nestjs/schedule`, `@nestjs/throttler`, Socket.IO
- TON SDKs (`@ton/ton`, `@ton/core`, `@ton/crypto`)
- Swagger (OpenAPI)

## Getting started

Requirements: Node.js 20+, Yarn 1, Docker (for PostgreSQL), and a Telegram bot from
[@BotFather](https://t.me/BotFather).

```bash
cp .env.example .env     # fill in TELEGRAM_BOT_TOKEN, ADMIN_TELEGRAM_IDS, JWT_SECRET, TON settings
docker compose up -d     # PostgreSQL on localhost:5432
yarn install
yarn start:dev           # http://localhost:3001/api, Swagger at /api/docs
```

The schema is created automatically by TypeORM (`synchronize: true` in
`src/config/database.config.ts`); turn that off and use migrations before running in production.

## Configuration

See [`.env.example`](.env.example).

| Variable | Description |
|----------|-------------|
| `PORT` | HTTP port (default `3001`) |
| `FRONTEND_URL` | Allowed CORS origin |
| `DATABASE_*` | PostgreSQL connection |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Token signing |
| `TELEGRAM_BOT_TOKEN` | Bot token; also used to verify Mini App init data |
| `ADMIN_TELEGRAM_IDS` | Comma-separated Telegram user IDs with admin rights |
| `TON_NETWORK` | `testnet` or `mainnet` |
| `TON_API_KEY` | toncenter.com API key |
| `MERCHANT_WALLET` | Wallet address that receives payments |
| `MERCHANT_WALLET_MNEMONIC` | Mnemonic of that wallet, used to send refunds. Keep it secret. |

## Scripts

| Command | Description |
|---------|-------------|
| `yarn start:dev` | Start in watch mode |
| `yarn build` | Compile to `dist/` |
| `yarn start:prod` | Run the compiled app |

## Disclaimer

This software is provided for educational purposes. Trading signals are not financial advice.

## License

[MIT](LICENSE)
