import cron, { ScheduledTask } from 'node-cron'
import { config } from '../config/env'
import { rebuildDailyAggregates } from '../modules/analytics/analytics.service'
import { runQueuedJob } from './jobRunner'

const JOB_NAME = 'DailyAggregatesJob'

const runDailyAggregatesJob = async () => {
  const result = await rebuildDailyAggregates({ trailingDays: 7 })
  console.log(
    `[${JOB_NAME}] Rebuilt ${result.devotional_rows} devotional rows from ${result.start_date} to ${result.end_date}`
  )
}

export const registerDailyAggregatesJob = (): ScheduledTask => {
  console.log(
    `[${JOB_NAME}] Registering cron at "${config.jobs.dailyAggregatesCron}" (UTC)`
  )

  return cron.schedule(
    config.jobs.dailyAggregatesCron,
    () => {
      void runQueuedJob(JOB_NAME, runDailyAggregatesJob)
    },
    {
      timezone: 'UTC',
    }
  )
}

export const runDailyAggregatesOnce = async () => {
  await runQueuedJob(JOB_NAME, runDailyAggregatesJob)
}
