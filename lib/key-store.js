import { finalizeEvent, getPublicKey } from 'nostr-tools/pure'

// The account key on this device (browser only). The secret key is encrypted
// with an AES-GCM key that WebCrypto creates as non-extractable, and both are
// kept in IndexedDB. Scripts on this site can ask the browser to decrypt, but
// the wrapping key itself can never be read out, copied or sent anywhere.
// The server never sees the secret key; it only receives signed events.

const DB_NAME = 'farmer-news'
const STORE = 'keys'
const RECORD = 'account'

function openDb () {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run (mode, fn) {
  const db = await openDb()
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const req = fn(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(req?.result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

export function keyStoreAvailable () {
  return typeof window !== 'undefined' && Boolean(window.indexedDB && window.crypto?.subtle)
}

// keep the secret key (Uint8Array) on this device, with the account's name
export async function saveAccount (secretKey, { name }) {
  const wrappingKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, wrappingKey, secretKey)
  const record = { wrappingKey, iv, ciphertext, pubkey: getPublicKey(secretKey), name, savedAt: Date.now() }
  await run('readwrite', store => store.put(record, RECORD))
}

// { pubkey, name } of the account kept on this device, or null
export async function loadAccount () {
  if (!keyStoreAvailable()) return null
  try {
    const record = await run('readonly', store => store.get(RECORD))
    return record ? { pubkey: record.pubkey, name: record.name } : null
  } catch {
    return null
  }
}

// sign an event template with the stored key; the decrypted key is wiped after use
export async function signWithStoredKey (template) {
  const record = await run('readonly', store => store.get(RECORD))
  if (!record) throw new Error('noStoredKey')
  const secretKey = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: record.iv }, record.wrappingKey, record.ciphertext))
  try {
    return finalizeEvent(template, secretKey)
  } finally {
    secretKey.fill(0)
  }
}

export async function forgetAccount () {
  await run('readwrite', store => store.delete(RECORD))
}
