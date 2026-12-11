// Demo data for local development: a few users, posts and nested replies.
// Run with `npm run seed`. Safe to run again: it replaces only the demo data.
// Refuses to run in production.
import { createHash } from 'node:crypto'
import { PrismaClient } from '@prisma/client'

if (process.env.NODE_ENV === 'production') {
  console.error('seed: refusing to run with NODE_ENV=production')
  process.exit(1)
}

const models = new PrismaClient()

// Fake public keys derived from a name. They are not real Nostr keys and
// nobody can sign in with them; they only mark rows as demo data.
const demoPubkey = name => createHash('sha256').update(`farmer.news demo:${name}`).digest('hex')

const USERS = [
  { name: 'jan_z_mazowsza', role: 'FARMER' },
  { name: 'gospodarstwo_kowalskich', role: 'FARMER' },
  { name: 'ania_sadowniczka', role: 'FARMER' },
  { name: 'marek_agro', role: 'MEMBER' },
  { name: 'pszczelarz_tomek', role: 'FARMER' },
  { name: 'kasia_z_miasta', role: 'MEMBER' }
]

// Replies are nested: each reply may have its own `replies`.
// `hoursAgo` places each post in time so the "new" order is visible.
const POSTS = [
  {
    user: 'jan_z_mazowsza',
    hoursAgo: 2,
    upvotes: 24,
    category: 'market',
    title: 'Ceny skupu pszenicy w grudniu: kto ile dostał?',
    text: 'U nas w skupie 820 zł/t za konsumpcyjną. Czy ktoś sprzedawał drożej? Zastanawiam się, czy trzymać do wiosny.',
    replies: [
      {
        user: 'gospodarstwo_kowalskich',
        text: 'Pod Płockiem 840 zł/t, ale przy białku powyżej 12,5%.',
        replies: [
          { user: 'jan_z_mazowsza', text: 'Dzięki, muszę zrobić badanie białka przed sprzedażą.' },
          { user: 'marek_agro', text: 'Na wiosnę w zeszłym roku ceny spadły, więc ja bym nie czekał.' }
        ]
      },
      { user: 'ania_sadowniczka', text: 'Ja sprzedałam w październiku po 790. Trochę żałuję.' }
    ]
  },
  {
    user: 'ania_sadowniczka',
    hoursAgo: 5,
    upvotes: 17,
    category: 'crops',
    title: 'Cięcie jabłoni zimą: kiedy zaczynacie?',
    text: 'Mam 4 ha sadu, głównie Gala i Ligol. Zaczynać cięcie już w styczniu, czy poczekać na koniec lutego?',
    replies: [
      {
        user: 'jan_z_mazowsza',
        text: 'Przy silnych mrozach lepiej poczekać. Rany po cięciu źle się goją poniżej -10°C.',
        replies: [
          { user: 'ania_sadowniczka', text: 'Racja, w tym roku zapowiadają mroźny styczeń.' }
        ]
      }
    ]
  },
  {
    user: 'marek_agro',
    hoursAgo: 9,
    upvotes: 31,
    category: 'subsidies',
    title: 'Nabór ARiMR na modernizację gospodarstw: terminy na 2027',
    url: 'https://www.gov.pl/web/arimr',
    replies: [
      { user: 'gospodarstwo_kowalskich', text: 'Czy ktoś składał wniosek przez platformę eWniosekPlus? Jak długo czekaliście na decyzję?' },
      {
        user: 'pszczelarz_tomek',
        text: 'Warto pilnować punktacji: młody rolnik i grupa producencka dają sporo punktów.',
        replies: [
          {
            user: 'kasia_z_miasta',
            text: 'Czy grupa producencka musi być zarejestrowana przed złożeniem wniosku?',
            replies: [
              { user: 'pszczelarz_tomek', text: 'Tak, wpis do rejestru musi być przed dniem złożenia wniosku.' }
            ]
          }
        ]
      }
    ]
  },
  {
    user: 'gospodarstwo_kowalskich',
    hoursAgo: 20,
    upvotes: 12,
    category: 'machinery',
    title: 'Używany ciągnik do 150 tys. zł: co polecacie?',
    text: 'Szukam ciągnika około 100 KM do prac polowych i transportu. Brać zachodni z dużym przebiegiem czy nowszy krajowy?',
    replies: [
      { user: 'jan_z_mazowsza', text: 'Zetor Proxima to dobry wybór w tej cenie, części łatwo dostępne.' },
      { user: 'marek_agro', text: 'Sprawdź historię serwisową. Przebieg w motogodzinach łatwo cofnąć.' }
    ]
  },
  {
    user: 'pszczelarz_tomek',
    hoursAgo: 30,
    upvotes: 8,
    category: 'livestock',
    title: 'Zimowla pszczół: straty po listopadowych przymrozkach',
    text: 'Na razie wszystkie 40 rodzin żyje, ale osyp większy niż rok temu. Jak u was?',
    replies: []
  },
  {
    user: 'kasia_z_miasta',
    hoursAgo: 50,
    upvotes: 5,
    category: 'weather',
    title: 'Prognoza na styczeń: mróz i mało śniegu',
    text: 'IMGW zapowiada mroźny i suchy styczeń. Martwię się o ozimine bez okrywy śnieżnej.',
    replies: [
      { user: 'gospodarstwo_kowalskich', text: 'Rzepak u nas dobrze rozwinięty, powinien przetrwać.' }
    ]
  }
]

function countReplies (replies = []) {
  return replies.reduce((n, r) => n + 1 + countReplies(r.replies), 0)
}

async function createReplies (tx, { replies = [], parent, root, usersByName, createdAt }) {
  let at = createdAt
  for (const reply of replies) {
    at = new Date(at.getTime() + 20 * 60 * 1000)
    const item = await tx.item.create({
      data: {
        text: reply.text,
        userId: usersByName[reply.user].id,
        parentId: parent.id,
        rootId: root.id,
        ncomments: countReplies(reply.replies),
        createdAt: at
      }
    })
    // materialized path, e.g. "1.4.7", as used by stacker.news's comment tree
    await tx.$executeRaw`UPDATE items SET path = (SELECT path FROM items WHERE id = ${parent.id}) || ${String(item.id)}::ltree WHERE id = ${item.id}`
    at = await createReplies(tx, { replies: reply.replies, parent: item, root, usersByName, createdAt: at })
  }
  return at
}

async function main () {
  const pubkeys = USERS.map(u => demoPubkey(u.name))

  await models.$transaction(async tx => {
    // remove earlier demo data; deleting users cascades to their items and votes
    const old = await tx.user.findMany({ where: { nostrPubkey: { in: pubkeys } }, select: { id: true } })
    if (old.length) {
      const ids = old.map(u => u.id)
      // replies can point at another demo user's post, so clear items first
      await tx.$executeRaw`DELETE FROM items WHERE "rootId" IN (SELECT id FROM items WHERE "userId" = ANY(${ids}))`
      await tx.item.deleteMany({ where: { userId: { in: ids } } })
      await tx.user.deleteMany({ where: { id: { in: ids } } })
    }

    const usersByName = {}
    for (const u of USERS) {
      usersByName[u.name] = await tx.user.create({
        data: { name: u.name, role: u.role, nostrPubkey: demoPubkey(u.name) }
      })
    }

    const now = Date.now()
    for (const post of POSTS) {
      const createdAt = new Date(now - post.hoursAgo * 60 * 60 * 1000)
      const item = await tx.item.create({
        data: {
          title: post.title,
          text: post.text,
          url: post.url,
          category: post.category,
          upvotes: post.upvotes,
          ncomments: countReplies(post.replies),
          userId: usersByName[post.user].id,
          createdAt
        }
      })
      await tx.$executeRaw`UPDATE items SET path = ${String(item.id)}::ltree WHERE id = ${item.id}`
      const last = await createReplies(tx, { replies: post.replies, parent: item, root: item, usersByName, createdAt })
      if (post.replies.length) {
        await tx.item.update({ where: { id: item.id }, data: { lastCommentAt: last } })
      }
    }
  }, { timeout: 30000 })

  const posts = POSTS.length
  const replies = POSTS.reduce((n, p) => n + countReplies(p.replies), 0)
  console.log(`seed: ${USERS.length} users, ${posts} posts, ${replies} replies`)
}

main()
  .catch(err => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => models.$disconnect())
