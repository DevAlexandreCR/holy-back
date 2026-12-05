import cron, { ScheduledTask } from 'node-cron'
import { config } from '../config/env'
import { runDevotionalTagAffinityDecay } from '../modules/devotionals/devotionalPersonalization.service'
import { runQueuedJob } from './jobRunner'

const JOB_NAME = 'DevotionalTagAffinityDecayJob'

const runTagAffinityDecayJob = async () => {
  const result = await runDevotionalTagAffinityDecay()
  console.log(`[${JOB_NAME}] Applied pending decay`, result)
}

export const registerDevotionalTagAffinityDecayJob = (): ScheduledTask => {
  console.log(
    `[${JOB_NAME}] Registering cron at "${config.jobs.devotionalTagAffinityDecayCron}" (UTC)`
  )

  return cron.schedule(
    config.jobs.devotionalTagAffinityDecayCron,
    () => {
      void runQueuedJob(JOB_NAME, runTagAffinityDecayJob)
    },
    {
      timezone: 'UTC',
    }
  )
}

export const runDevotionalTagAffinityDecayOnce = async () => {
  await runQueuedJob(JOB_NAME, runTagAffinityDecayJob)
}
