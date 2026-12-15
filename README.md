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
npm run migrate:dev   # create the tables (users, items, votes)
npm run seed          # add demo users, posts and replies (optional)
npm run dev           # start the site
```

Open http://localhost:3000 (Polish) or http://localhost:3000/en (English).
Click a "komentarze" link to see a post with its replies.

### Every next time

```sh
npm run db:up         # start Postgres again (your data is still there)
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
  names; with the temporary dev sign-in you can still act as them by typing their name. Re-running it resets the demo posts' times
  ("2 hours ago") to the moment you ran it. It refuses to run with `NODE_ENV=production`.
- All of these use `.env.development`, which points at `localhost`. Put local overrides and
  secrets in `.env.local`; it is not committed.
- On a server, run `npm run migrate` (applies migrations only). Never run the seed or reset there.

### Signing in while developing

Real sign-in arrives in the "Accounts and sign-in" milestone. Until then `/login` is a
**temporary dev sign-in**: type any name (letters, digits, `_`) and you are that user; a new
name creates a new account, and the "I am a farmer" box gives it the farmer badge. Demo
users from the seed work too, e.g. `jan_z_mazowsza`.

It is on in `npm run dev` and off in production builds. Set `DEV_LOGIN=true` to turn it on
for a test server (anyone can then act as anyone), or `DEV_LOGIN=false` to turn it off.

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
npm run worker:dev    # runs pg-boss jobs; today only a heartbeat every 15 minutes
```

## Checks

```sh
npm run lint    # standard
npm test        # node --test
npm run build
```

`test/db.test.js` runs posts, replies and votes against a real database when `DATABASE_URL`
is set, e.g. `npx dotenv -e .env.development -- npm test`; without it those tests are skipped.

CI runs the same checks plus the migrations against Postgres on every push and pull request.

## Layout

| Path | What |
| --- | --- |
| `pages/` | Next.js pages; `pages/api/graphql.js` is the GraphQL endpoint |
| `api/` | GraphQL schema (`typeDefs`), `resolvers`, Prisma client (`models`) |
| `components/` | React components |
| `fragments/` | GraphQL queries used by the front end |
| `api/item/` | Ranking SQL and the draft-then-publish step |
| `lib/` | Shared helpers (`i18n.js`, `apollo.js`, validation, cursors, dev sign-in) |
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
