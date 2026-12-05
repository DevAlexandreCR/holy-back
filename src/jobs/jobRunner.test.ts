import assert from 'node:assert/strict'
import test from 'node:test'
import { runQueuedJob, runStandaloneJob } from './jobRunner'

const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms))

test('jobs submitted together run sequentially without overlapping', async () => {
  const events: string[] = []

  const makeBody = (name: string, ms: number) => async () => {
    events.push(`${name}:start`)
    await delay(ms)
    events.push(`${name}:end`)
  }

  await Promise.all([
    runQueuedJob('sequential-job-a', makeBody('a', 20)),
    runQueuedJob('sequential-job-b', makeBody('b', 5)),
    runQueuedJob('sequential-job-c', makeBody('c', 5)),
  ])

  assert.deepEqual(events, [
    'a:start',
    'a:end',
    'b:start',
    'b:end',
    'c:start',
    'c:end',
  ])
})

test('a throwing job does not block the next queued job', async () => {
  const events: string[] = []

  await runQueuedJob('failing-job', async () => {
    events.push('failing-job:start')
    throw new Error('boom')
  })

  await runQueuedJob('next-job', async () => {
    events.push('next-job:ran')
  })

  assert.deepEqual(events, ['failing-job:start', 'next-job:ran'])
})

test('a duplicate pending submission of the same job is skipped', async () => {
  const events: string[] = []

  const first = runQueuedJob('dup-job', async () => {
    events.push('first:start')
    await delay(10)
    events.push('first:end')
  })
  const second = runQueuedJob('dup-job', async () => {
    events.push('second:ran')
  })

  await Promise.all([first, second])

  assert.deepEqual(events, ['first:start', 'first:end'])
})

test('the returned promise resolves only after the job body has finished', async () => {
  let bodyFinished = false

  const result = runQueuedJob('settle-job', async () => {
    await delay(10)
    bodyFinished = true
  })

  assert.equal(bodyFinished, false)
  await result
  assert.equal(bodyFinished, true)
})

test('a standalone job runs while a queued job is still in progress', async () => {
  const events: string[] = []

  const queuedPromise = runQueuedJob('slow-queued-job', async () => {
    events.push('queued:start')
    await delay(30)
    events.push('queued:end')
  })

  await delay(5)

  await runStandaloneJob('standalone-job', async () => {
    events.push('standalone:ran')
  })

  await queuedPromise

  assert.deepEqual(events, ['queued:start', 'standalone:ran', 'queued:end'])
})
