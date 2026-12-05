import cron, { ScheduledTask } from 'node-cron'
import { config } from '../config/env'
import { ensureHolyversoDailyBatch } from '../modules/holyverso/holyversoGeneration.service'
import { runQueuedJob } from './jobRunner'

const JOB_NAME = 'HolyversoDailyPlannerJob'

const runPlannerJob = async () => {
  if (!config.holyverso.isConfigured) {
    console.log(`[${JOB_NAME}] Skipping run because HolyVerso is not configured`)
    return
  }

  const batch = await ensureHolyversoDailyBatch()
  console.log(`[${JOB_NAME}] Planned batch`, {
    batchId: batch?.id ?? null,
    localDate: batch?.localDate ?? null,
    slots: batch?.slots.length ?? 0,
  })
}

export const registerHolyversoDailyPlannerJob = (): ScheduledTask => {
  console.log(
    `[${JOB_NAME}] Registering cron at "${config.jobs.holyversoDailyPlannerCron}" (UTC)`
  )

  return cron.schedule(
    config.jobs.holyversoDailyPlannerCron,
    () => {
      void runQueuedJob(JOB_NAME, runPlannerJob)
    },
    {
      timezone: 'UTC',
    }
  )
}

export const runHolyversoDailyPlannerOnce = async () => {
  await runQueuedJob(JOB_NAME, runPlannerJob)
}
