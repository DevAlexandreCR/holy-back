import cron, { ScheduledTask } from 'node-cron'
import { config } from '../config/env'
import { sendDailyReminderNotifications } from '../modules/notifications/notification.service'
import { runQueuedJob } from './jobRunner'

const JOB_NAME = 'DailyReminderJob'

const runDailyReminderJob = async () => {
  const result = await sendDailyReminderNotifications()
  console.log(`[${JOB_NAME}] Evaluated daily reminder notifications`, result)
}

export const registerDailyReminderJob = (): ScheduledTask => {
  console.log(
    `[${JOB_NAME}] Registering cron at "${config.jobs.dailyReminderCron}" (UTC)`
  )

  return cron.schedule(
    config.jobs.dailyReminderCron,
    () => {
      void runQueuedJob(JOB_NAME, runDailyReminderJob)
    },
    {
      timezone: 'UTC',
    }
  )
}

export const runDailyReminderOnce = async () => {
  await runQueuedJob(JOB_NAME, runDailyReminderJob)
}
