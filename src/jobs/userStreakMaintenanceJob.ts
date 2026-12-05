import cron, { ScheduledTask } from 'node-cron'
import { config } from '../config/env'
import { runUserStreakMaintenance } from '../modules/devotionals/devotionalEngagement.service'
import { runQueuedJob } from './jobRunner'

const JOB_NAME = 'UserStreakMaintenanceJob'

const runStreakMaintenanceJob = async () => {
  const result = await runUserStreakMaintenance()
  console.log(
    `[${JOB_NAME}] Reconciled ${result.processed} user streaks`
  )
}

export const registerUserStreakMaintenanceJob = (): ScheduledTask => {
  console.log(
    `[${JOB_NAME}] Registering cron at "${config.jobs.userStreakMaintenanceCron}" (UTC)`
  )

  return cron.schedule(
    config.jobs.userStreakMaintenanceCron,
    () => {
      void runQueuedJob(JOB_NAME, runStreakMaintenanceJob)
    },
    {
      timezone: 'UTC',
    }
  )
}

export const runUserStreakMaintenanceOnce = async () => {
  await runQueuedJob(JOB_NAME, runStreakMaintenanceJob)
}
