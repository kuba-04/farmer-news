# Farmer News Club

Wiadomości i dyskusje dla rolników: a Hacker News for farmers.

Farmer News Club (farmernews.club) reuses the shape of [stacker.news](https://github.com/stackernews/stacker.news)
(Next.js pages router, Apollo GraphQL, Prisma, pg-boss) so its code can be ported
piece by piece. Code ported from stacker.news is MIT-licensed; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Run it locally

You need Node 22 and Docker Desktop (it must be running).
Run every command from the `farmer.news` folder.

### First time

```sh
npm install           # install packages (also generates the Prisma client)
npm run db:up         # start Postgres 16 in Docker on localhost:5432 and wait until it is ready
npm run migrate:dev   # create the tables (users, items, votes, sessions)
npm run seed          # add demo users, posts and replies (optional)
npm run dev           # start the site
```

Open http://localhost:3000 (Polish) or http://localhost:3000/en (English).
Click a "komentarze" link to see a post with its replies.

### Every next time

```sh
npm install           # only when package.json changed (e.g. after pulling new work)
npm run db:up         # start Postgres again (your data is still there)
npm run migrate:dev   # only when there are new migrations; safe to run anyway
npm run dev
```

Stop the site with Ctrl+C. Stop the database with `npm run db:stop`.

### Database commands

| Command | What it does | Your data |
| --- | --- | --- |
| `npm run db:up` | Starts Postgres in Docker | Kept |
| `npm run db:stop` | Stops Postgres | Kept |
| `npm run migrate:dev` | Applies new migrations from `prisma/migrations/`; does nothing if all are applied | Kept |
| `npm run seed` | Deletes the demo users and their posts, then creates them again | Demo data replaced, everything else kept |
| `npm run db:reset` | Drops all tables, re-applies the migrations, then runs the seed | **All deleted**, demo data added back |
| `npm run db:empty` | Same as `db:reset` but without the seed | **All deleted**, tables left empty |
| `npm run db:studio` | Opens Prisma Studio in the browser to look at and edit rows | Kept |
| `docker compose down -v` | Removes the Postgres container and its volume | **All deleted**, run `db:up` and `migrate:dev` again |

### How the data is stored

- Postgres keeps its files in a Docker volume called `db`, so data survives restarts of
  the database, the site and your computer. Nothing is wiped unless you run one of the
  commands marked **All deleted** above.
- `migrate:dev` records which migrations ran in a `_prisma_migrations` table, so running it
  again is safe. When `prisma/schema.prisma` changes, it also writes the new migration file.
- The seed writes ordinary rows through Prisma. Demo users have fake keys made from their
  names, so nobody can sign in as them. Re-running it resets the demo posts' times
  ("2 hours ago") to the moment you ran it. It refuses to run with `NODE_ENV=production`.
- All of these use `.env.development`, which points at `localhost`. Put local overrides and
  secrets in `.env.local`; it is not committed.
- On a server, run `npm run migrate` (applies migrations only). Never run the seed or reset there.

### Accounts and sign-in

There are no passwords or emails. Open http://localhost:3000/login:

- **Załóż konto** (`/signup`): pick a name. The browser makes a key from a new
  12-word recovery code, creates the account and shows the code once. The key stays
  in this browser (IndexedDB, encrypted with a WebCrypto key that cannot be read out).
  The server only ever gets the public key.
- **Coming back** on the same browser signs you in by itself. After **wyloguj** it
  does not, until you click "Kontynuuj jako …" on `/login`.
- **Another device** (`/recover`): type the 12 words.
- **Więcej opcji** on `/login`: sign in with a Nostr browser extension (NIP-07) or a
  remote signer (NIP-46). A first sign-in this way creates an account named `rolnik_…`.

How it works: the browser asks for a one-time challenge (`/api/auth/challenge`), signs
an event that carries it and sends it to `/api/auth/signin`, which checks the signature
(`api/auth/verify.js`) and sets an `HttpOnly` session cookie. Only a hash of the cookie
is stored (`sessions` table). The worker removes expired challenges and sessions.

`NEXT_PUBLIC_URL` must be the address you open the site at (it is `http://localhost:3000`
in `.env.development`): sign-in events are bound to it, so opening the site at
`http://127.0.0.1:3000` will fail to sign in.

The seed's demo users have made-up keys, so nobody can sign in as them; create your own
account to post. Every page is sent with a strict Content-Security-Policy (only the
site's own scripts may run; `next.config.js`).

### Posts, replies and votes

- `/post` writes a post: a title, a category, and a link, markdown text, or both.
  Authors can edit a post or reply for 10 minutes and delete it at any time.
- `/items/<id>` shows a post and its replies, 8 levels deep, sorted hot, new or top.
  The same URL with a reply's id shows that reply and the replies under it.
- `/`, `/new`, `/top` and `/c/<category>` (`crops`, `livestock`, `machinery`, `market`,
  `subsidies`, `weather`) list posts, 30 a page. Hot is points over age, like Hacker News
  (`api/item/ranking.js`).
- Upvotes are free, one per user per item, and can be taken back.
- Every item is saved as a draft and then published (`api/item/publish.js`). Today that
  happens at once; paid posting will publish only after the BLIK payment.

### Background worker (optional for now)

```sh
npm run worker:dev    # runs pg-boss jobs: a heartbeat, and hourly cleanup of expired sign-ins
```

## Data access and moving to Supabase

Resolvers, API routes and worker jobs never use Prisma or SQL directly. They get a
`stores` object with small interfaces (`api/stores/index.js`): `items`, `votes`, `users`
and `auth`. Two adapters implement them:

- `api/stores/postgres`: Prisma on any Postgres 16 with the `citext` and `ltree` extensions
- `api/stores/memory`: in memory, for fast tests

Both must pass the same contract tests (`test/stores.contract.js`). Adding a new kind of
data means adding a method to a store and to both adapters, plus a contract test.

### Run on Supabase

Supabase is used only as the database (not Supabase Auth or its SDK). Nothing in the
code changes; only the environment:

1. Create a Supabase project in an EU region (e.g. Frankfurt).
2. In **Connect**, copy two connection strings and put them in `.env.local`
   (or the server's environment):

   ```sh
   # transaction pooler, port 6543; pgbouncer=true is needed by Prisma 5
   DATABASE_URL="postgresql://postgres.<ref>:<password>@aws-0-eu-central-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"
   # session pooler or direct connection, port 5432; used by migrations
   DIRECT_URL="postgresql://postgres.<ref>:<password>@aws-0-eu-central-1.pooler.supabase.com:5432/postgres"
   ```

3. Run `npm run migrate` once. The migrations create the `citext` and `ltree`
   extensions, which Supabase supports.

To check the adapter against it, run `npx dotenv -e .env.local -- npm test`: the
Postgres contract tests run whenever `DATABASE_URL` is set. Don't run the seed or
`db:reset` against a shared database.

## Checks

```sh
npm run lint    # standard
npm test        # node --test
npm run build
```

`test/db.test.js` and `test/stores.postgres.test.js` run against a real database when
`DATABASE_URL` is set, e.g. `npx dotenv -e .env.development -- npm test`; without it those
tests are skipped and only the in-memory adapter is tested.

CI runs the same checks plus the migrations against Postgres on every push and pull request.

## Layout

| Path | What |
| --- | --- |
| `pages/` | Next.js pages; `pages/api/graphql.js` is the GraphQL endpoint |
| `api/` | GraphQL schema (`typeDefs`), `resolvers`, data access (`stores`), sign-in (`auth`) |
| `components/` | React components |
| `fragments/` | GraphQL queries used by the front end |
| `api/item/` | Ranking SQL and the draft-then-publish step |
| `lib/` | Shared helpers (`i18n.js`, `apollo.js`, validation, cursors, browser key store and sign-in) |
| `messages/` | UI text: `pl.json` (default) and `en.json` |
| `prisma/` | `schema.prisma` and migrations |
| `worker/` | pg-boss background worker |
| `test/` | `node --test` tests |

## Language rules

- Every visible string lives in `messages/*.json`; `pl` is the default locale, `en` is under `/en`.
- `test/messages.test.js` fails if the locales have different keys or a message is not valid ICU.
- URL paths, slugs and code stay in English (`/login`, `/recover`, `/c/crops`); only visible text is Polish.

## License

[MIT](LICENSE). Code ported from stacker.news is also MIT; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
