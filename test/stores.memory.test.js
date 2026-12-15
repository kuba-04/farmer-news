import { createMemoryStores } from '@/api/stores/memory'
import { storeContract } from './stores.contract.js'

storeContract('memory', { setup: async () => createMemoryStores() })
