import cron, { ScheduledTask } from 'node-cron'
import { config } from '../config/env'
import { sendStreakRiskNotifications } from '../modules/notifications/notification.service'
import { runQueuedJob } from './jobRunner'

const JOB_NAME = 'DevotionalStreakRiskJob'

const runStreakRiskJob = async () => {
  const result = await sendStreakRiskNotifications()
  console.log(`[${JOB_NAME}] Evaluated streak-risk notifications`, result)
}

export const registerDevotionalStreakRiskJob = (): ScheduledTask => {
  console.log(
    `[${JOB_NAME}] Registering cron at "${config.jobs.devotionalStreakRiskCron}" (UTC)`
  )

  return cron.schedule(
    config.jobs.devotionalStreakRiskCron,
    () => {
      void runQueuedJob(JOB_NAME, runStreakRiskJob)
    },
    {
      timezone: 'UTC',
    }
  )
}

export const runDevotionalStreakRiskOnce = async () => {
  await runQueuedJob(JOB_NAME, runStreakRiskJob)
}
