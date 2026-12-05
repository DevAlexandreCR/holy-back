import cron, { ScheduledTask } from 'node-cron'
import { config } from '../config/env'
import { runDevotionalDailyFeatureCandidateRefresh } from '../modules/devotionals/devotionalPersonalization.service'
import { runQueuedJob } from './jobRunner'

const JOB_NAME = 'DevotionalDailyFeatureCandidatesJob'

const runDailyFeatureCandidatesJob = async () => {
  const result = await runDevotionalDailyFeatureCandidateRefresh()
  console.log(`[${JOB_NAME}] Refreshed candidate pools`, result)
}

export const registerDevotionalDailyFeatureCandidatesJob = (): ScheduledTask => {
  console.log(
    `[${JOB_NAME}] Registering cron at "${config.jobs.devotionalDailyFeatureCandidatesCron}" (UTC)`
  )

  return cron.schedule(
    config.jobs.devotionalDailyFeatureCandidatesCron,
    () => {
      void runQueuedJob(JOB_NAME, runDailyFeatureCandidatesJob)
    },
    {
      timezone: 'UTC',
    }
  )
}

export const runDevotionalDailyFeatureCandidatesOnce = async () => {
  await runQueuedJob(JOB_NAME, runDailyFeatureCandidatesJob)
}
