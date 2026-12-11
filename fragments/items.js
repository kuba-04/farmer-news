import { gql } from '@apollo/client'

export const ITEMS = gql`
  query Items($sort: Sort, $cursor: String) {
    items(sort: $sort, cursor: $cursor) {
      cursor
      items {
        id
        createdAt
        title
        url
        category
        upvotes
        ncomments
        user {
          id
          name
        }
      }
    }
  }
`

export const ITEM = gql`
  query Item($id: ID!) {
    item(id: $id) {
      id
      createdAt
      title
      text
      url
      category
      upvotes
      ncomments
      user {
        id
        name
        role
      }
      comments {
        id
        parentId
        createdAt
        text
        user {
          id
          name
          role
        }
      }
    }
  }
`
