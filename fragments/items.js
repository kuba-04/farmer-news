import { gql } from '@apollo/client'

export const ITEM_FIELDS = gql`
  fragment ItemFields on Item {
    id
    createdAt
    title
    url
    text
    category
    upvotes
    ncomments
    parentId
    rootId
    deleted
    mine
    meVote
    editableUntil
    user {
      id
      name
      role
    }
  }
`

export const ITEMS = gql`
  ${ITEM_FIELDS}
  query Items($sort: Sort, $category: String, $cursor: String) {
    items(sort: $sort, category: $category, cursor: $cursor) {
      cursor
      items {
        ...ItemFields
      }
    }
  }
`

export const ITEM = gql`
  ${ITEM_FIELDS}
  query Item($id: ID!, $sort: Sort) {
    item(id: $id) {
      ...ItemFields
      root {
        id
        title
      }
      comments(sort: $sort) {
        ...ItemFields
      }
    }
  }
`

export const UPSERT_POST = gql`
  ${ITEM_FIELDS}
  mutation UpsertPost($id: ID, $input: PostInput!) {
    upsertPost(id: $id, input: $input) {
      ...ItemFields
    }
  }
`

export const UPSERT_COMMENT = gql`
  ${ITEM_FIELDS}
  mutation UpsertComment($id: ID, $parentId: ID, $text: String!) {
    upsertComment(id: $id, parentId: $parentId, text: $text) {
      ...ItemFields
    }
  }
`

export const TOGGLE_UPVOTE = gql`
  mutation ToggleUpvote($id: ID!) {
    toggleUpvote(id: $id) {
      id
      upvotes
      meVote
    }
  }
`

export const DELETE_ITEM = gql`
  ${ITEM_FIELDS}
  mutation DeleteItem($id: ID!) {
    deleteItem(id: $id) {
      ...ItemFields
    }
  }
`
