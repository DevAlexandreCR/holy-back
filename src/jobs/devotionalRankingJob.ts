import cron, { ScheduledTask } from 'node-cron'
import { rescoreDevotionals } from '../modules/devotionals/devotional.service'
import { runQueuedJob } from './jobRunner'

const DEVOTIONAL_RANKING_CRON = '*/15 * * * *'
const JOB_NAME = 'DevotionalRankingJob'

const runRankingJob = async () => {
  const result = await rescoreDevotionals()
  console.log(`[${JOB_NAME}] Rescored ${result.rescored} devotionals`)
}

export const registerDevotionalRankingJob = (): ScheduledTask => {
  console.log(
    `[${JOB_NAME}] Registering cron at "${DEVOTIONAL_RANKING_CRON}" (UTC)`
  )

  return cron.schedule(
    DEVOTIONAL_RANKING_CRON,
    () => {
      void runQueuedJob(JOB_NAME, runRankingJob)
    },
    {
      timezone: 'UTC',
    }
  )
}

export const runDevotionalRankingOnce = async () => {
  await runQueuedJob(JOB_NAME, runRankingJob)
}
