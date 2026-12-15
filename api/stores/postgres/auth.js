// AuthStore on Postgres: one-time sign-in challenges and session tokens (hashed).
export function createAuthStore (prisma) {
  return {
    async createChallenge ({ k1, expiresAt }) {
      await prisma.authChallenge.create({ data: { k1, expiresAt } })
    },

    // Delete the challenge and say whether it existed and was still valid.
    // One delete statement, so two requests cannot both use the same k1.
    async consumeChallenge (k1, now = new Date()) {
      const rows = await prisma.$queryRaw`
        DELETE FROM auth_challenges WHERE k1 = ${k1} RETURNING expires_at AS "expiresAt"`
      // the row is gone either way; an expired one simply does not count
      return rows.length > 0 && rows[0].expiresAt > now
    },

    async createSession ({ tokenHash, userId, expiresAt }) {
      await prisma.session.create({ data: { tokenHash, userId, expiresAt } })
    },

    // the session for this token hash, or null when unknown or expired
    async getSession (tokenHash, now = new Date()) {
      const session = await prisma.session.findUnique({ where: { tokenHash } })
      if (!session || session.expiresAt <= now) return null
      return session
    },

    async deleteSession (tokenHash) {
      await prisma.session.deleteMany({ where: { tokenHash } })
    },

    // remove expired challenges and sessions; returns how many rows went
    async deleteExpired (now = new Date()) {
      const [challenges, sessions] = await prisma.$transaction([
        prisma.authChallenge.deleteMany({ where: { expiresAt: { lte: now } } }),
        prisma.session.deleteMany({ where: { expiresAt: { lte: now } } })
      ])
      return challenges.count + sessions.count
    }
  }
}
