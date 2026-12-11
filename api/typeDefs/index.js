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
    parentId: ID
    user: User!
    "every reply under a post, oldest first; the client nests them by parentId"
    comments: [Item!]!
  }

  type Items {
    cursor: String
    items: [Item!]!
  }

  type Query {
    health: String!
    me: User
    items(sort: Sort = HOT, cursor: String): Items!
    item(id: ID!): Item
  }
`
