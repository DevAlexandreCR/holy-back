import cron, { ScheduledTask } from 'node-cron'
import { config } from '../config/env'
import { publishDueHolyversoSlots } from '../modules/holyverso/holyversoGeneration.service'
import { runStandaloneJob } from './jobRunner'

const JOB_NAME = 'HolyversoSlotPublisherJob'

const runSlotPublisherJob = async () => {
  if (!config.holyverso.isConfigured) {
    console.log(`[${JOB_NAME}] Skipping run because HolyVerso is not configured`)
    return
  }

  const result = await publishDueHolyversoSlots()
  console.log(`[${JOB_NAME}] Processed due slots`, result)
}

export const registerHolyversoSlotPublisherJob = (): ScheduledTask => {
  console.log(
    `[${JOB_NAME}] Registering cron at "${config.jobs.holyversoSlotPublisherCron}" (UTC)`
  )

  return cron.schedule(
    config.jobs.holyversoSlotPublisherCron,
    () => {
      void runStandaloneJob(JOB_NAME, runSlotPublisherJob)
    },
    {
      timezone: 'UTC',
    }
  )
}

export const runHolyversoSlotPublisherOnce = async () => {
  await runStandaloneJob(JOB_NAME, runSlotPublisherJob)
}
