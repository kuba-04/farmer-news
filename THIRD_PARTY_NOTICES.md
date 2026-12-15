# Third-party notices

Parts of Farmer News Club are copied or adapted from [stacker.news](https://github.com/stackernews/stacker.news),
which is released under the MIT License below. Files that contain such code say so in a comment:

- `scripts/register-alias.mjs`
- `pages/api/graphql.js` (the Content-Type check on GET requests)
- `lib/cursor.js` (offset cursors pinned to the first page's time)
- `api/resolvers/item.js` (item list and item page resolvers)
- `api/stores/postgres/items.js` (item list and the ltree comment tree query, moved from `api/resolvers/item.js`)
- `api/auth/verify.js` (signed sign-in event check, from `nostrEventAuth`)
- `lib/auth-event.js` (the sign-in event with a challenge tag)
- `components/more-options.js` (NIP-07 and NIP-46 sign-in, from `components/nostr-auth.js`)
- `components/comment.js` (comment layout: collapse, reply, edit window, deeper-thread link)

Add each newly ported file to this list.

---

MIT License

Copyright (c) 2021 stacker.news

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.