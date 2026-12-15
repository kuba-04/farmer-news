// Fixed categories. The slug is used in URLs (/c/crops) and stored on posts;
// labels live in messages/*.json under "Categories".
export const CATEGORIES = ['crops', 'livestock', 'machinery', 'market', 'subsidies', 'weather']

export function isCategory (slug) {
  return CATEGORIES.includes(slug)
}
