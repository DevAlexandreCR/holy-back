import cron, { ScheduledTask } from 'node-cron'
import { config } from '../config/env'
import { sendWinbackNotifications } from '../modules/notifications/notification.service'
import { runQueuedJob } from './jobRunner'

const JOB_NAME = 'WinbackJob'

const runWinbackJob = async () => {
  const result = await sendWinbackNotifications()
  console.log(`[${JOB_NAME}] Evaluated winback notifications`, result)
}

export const registerWinbackJob = (): ScheduledTask => {
  console.log(`[${JOB_NAME}] Registering cron at "${config.jobs.winbackCron}" (UTC)`)

  return cron.schedule(
    config.jobs.winbackCron,
    () => {
      void runQueuedJob(JOB_NAME, runWinbackJob)
    },
    {
      timezone: 'UTC',
    }
  )
}

export const runWinbackOnce = async () => {
  await runQueuedJob(JOB_NAME, runWinbackJob)
}
