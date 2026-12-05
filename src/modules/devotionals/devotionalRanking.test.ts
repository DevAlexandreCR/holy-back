import assert from 'node:assert/strict'
import test from 'node:test'
import { DevotionalPublicationState } from '@prisma/client'
import {
  applyRankingUpdates,
  type RankingTransactionRunner,
} from './devotional.service'

type StoredUpdate = {
  rankingScore: number
  lastScoredAt: Date
  publicationState: DevotionalPublicationState
  featuredUntil: Date | null
}

const buildFakeTransactionRunner = (params: {
  store: Map<string, StoredUpdate>
  failingDevotionalId?: string
}): RankingTransactionRunner => {
  return async (run) => {
    const tx = {
      devotional: {
        update: async ({
          where,
          data,
        }: {
          where: { id: string }
          data: StoredUpdate
        }) => {
          if (where.id === params.failingDevotionalId) {
            throw new Error(`simulated failure for ${where.id}`)
          }
          params.store.set(where.id, data)
          return data
        },
      },
      devotionalStateTransitionEvent: {
        create: async ({ data }: { data: unknown }) => data,
      },
    }

    return run(tx as any)
  }
}

test('applyRankingUpdates commits each candidate in its own transaction and reports newly featured ids', async () => {
  const store = new Map<string, StoredUpdate>()
  const transactionRunner = buildFakeTransactionRunner({ store })
  const now = new Date()

  const { newlyFeaturedIds } = await applyRankingUpdates(
    [
      {
        devotionalId: 'a',
        fromPublicationState: DevotionalPublicationState.PUBLISHED_LOW_REACH,
        toPublicationState: DevotionalPublicationState.FEATURED,
        score: 42,
        featuredUntil: new Date(now.getTime() + 60 * 60 * 1000),
        scoredAt: now,
      },
      {
        devotionalId: 'b',
        fromPublicationState: DevotionalPublicationState.TRENDING,
        toPublicationState: DevotionalPublicationState.TRENDING,
        score: 10,
        featuredUntil: null,
        scoredAt: now,
      },
    ],
    transactionRunner
  )

  assert.deepEqual(newlyFeaturedIds, ['a'])
  assert.equal(
    store.get('a')?.publicationState,
    DevotionalPublicationState.FEATURED
  )
  assert.equal(
    store.get('b')?.publicationState,
    DevotionalPublicationState.TRENDING
  )
})

test('applyRankingUpdates keeps the other candidates scored when one fails to persist', async () => {
  const store = new Map<string, StoredUpdate>()
  const transactionRunner = buildFakeTransactionRunner({
    store,
    failingDevotionalId: 'b',
  })
  const now = new Date()

  const { newlyFeaturedIds } = await applyRankingUpdates(
    [
      {
        devotionalId: 'a',
        fromPublicationState: DevotionalPublicationState.PUBLISHED_LOW_REACH,
        toPublicationState: DevotionalPublicationState.TRENDING,
        score: 15,
        featuredUntil: null,
        scoredAt: now,
      },
      {
        devotionalId: 'b',
        fromPublicationState: DevotionalPublicationState.PUBLISHED_LOW_REACH,
        toPublicationState: DevotionalPublicationState.FEATURED,
        score: 99,
        featuredUntil: new Date(now.getTime() + 60 * 60 * 1000),
        scoredAt: now,
      },
      {
        devotionalId: 'c',
        fromPublicationState: DevotionalPublicationState.TRENDING,
        toPublicationState: DevotionalPublicationState.FEATURED,
        score: 55,
        featuredUntil: new Date(now.getTime() + 60 * 60 * 1000),
        scoredAt: now,
      },
    ],
    transactionRunner
  )

  assert.equal(
    store.get('a')?.publicationState,
    DevotionalPublicationState.TRENDING
  )
  assert.equal(store.has('b'), false)
  assert.equal(
    store.get('c')?.publicationState,
    DevotionalPublicationState.FEATURED
  )
  assert.deepEqual(newlyFeaturedIds, ['c'])
})
