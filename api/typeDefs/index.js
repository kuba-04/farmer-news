import { gql } from 'graphql-tag'

export default gql`
  scalar Date

  enum Role {
    MEMBER
    FARMER
    ADMIN
  }

  enum Sort {
    HOT
    NEW
    TOP
  }

  type User {
    id: ID!
    name: String
    role: Role!
    createdAt: Date!
  }

  type Item {
    id: ID!
    createdAt: Date!
    title: String
    text: String
    url: String
    category: String
    upvotes: Int!
    ncomments: Int!
    lastCommentAt: Date
    parentId: ID
    rootId: ID
    "the post a reply belongs to"
    root: Item
    user: User!
    deleted: Boolean!
    "true when the signed-in user wrote this item"
    mine: Boolean!
    "true when the signed-in user upvoted this item"
    meVote: Boolean!
    "until when the author may edit; null once the edit window has passed"
    editableUntil: Date
    """
    Replies under this item, up to 8 levels deep, as a flat list
    sorted for display; the client nests them by parentId.
    """
    comments(sort: Sort = HOT): [Item!]!
  }

  type Items {
    cursor: String
    items: [Item!]!
  }

  type Query {
    health: String!
    me: User
    items(sort: Sort = HOT, category: String, cursor: String): Items!
    item(id: ID!): Item
  }

  input PostInput {
    title: String!
    url: String
    text: String
    category: String!
  }

  type Mutation {
    "create a post, or edit one when id is given"
    upsertPost(id: ID, input: PostInput!): Item!
    "reply to a post or reply (parentId), or edit a reply when id is given"
    upsertComment(id: ID, parentId: ID, text: String!): Item!
    "upvote an item, or take the upvote back"
    toggleUpvote(id: ID!): Item!
    deleteItem(id: ID!): Item!
  }
`
