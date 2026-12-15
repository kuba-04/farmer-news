import { PrismaClient } from '@prisma/client'

// Reuse one client across hot reloads in development.
const globalForPrisma = globalThis

const models = globalForPrisma.prisma || new PrismaClient({
  log: process.env.PRISMA_LOG ? ['query', 'warn', 'error'] : ['warn', 'error']
})

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = models

export default models
