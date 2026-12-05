import cron, { ScheduledTask } from 'node-cron'
import { config } from '../config/env'
import { flushPendingReactionNotificationPushes } from '../modules/notifications/notificationInbox.service'
import { runQueuedJob } from './jobRunner'

const JOB_NAME = 'NotificationInboxFlushJob'

const runNotificationInboxFlushJob = async () => {
  const result = await flushPendingReactionNotificationPushes()
  console.log(`[${JOB_NAME}] Processed creator-activity notification windows`, result)
}

export const registerNotificationInboxFlushJob = (): ScheduledTask => {
  console.log(
    `[${JOB_NAME}] Registering cron at "${config.jobs.notificationInboxFlushCron}" (UTC)`
  )

  return cron.schedule(
    config.jobs.notificationInboxFlushCron,
    () => {
      void runQueuedJob(JOB_NAME, runNotificationInboxFlushJob)
    },
    {
      timezone: 'UTC',
    }
  )
}

export const runNotificationInboxFlushOnce = async () => {
  await runQueuedJob(JOB_NAME, runNotificationInboxFlushJob)
}
