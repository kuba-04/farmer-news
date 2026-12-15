// Limits shared by the API and the UI. Values follow stacker.news where it has one.
export const ITEMS_LIMIT = 30
// replies to a post are shown this many levels deep; deeper threads link to the reply's own page
export const COMMENT_DEPTH_LIMIT = 8
// authors can edit a post or reply for 10 minutes after posting
export const ITEM_EDIT_SECONDS = 600

export const TITLE_MIN = 3
export const TITLE_MAX = 180
export const TEXT_MAX = 10000
export const URL_MAX = 2048
export const NAME_MAX = 32
