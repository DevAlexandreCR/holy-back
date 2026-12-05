export type JobBody = () => Promise<void> | void

interface JobEntry {
  active: boolean
}

const jobEntries = new Map<string, JobEntry>()
let queueTail: Promise<void> = Promise.resolve()

const getEntry = (jobName: string): JobEntry => {
  let entry = jobEntries.get(jobName)
  if (!entry) {
    entry = { active: false }
    jobEntries.set(jobName, entry)
  }
  return entry
}

const executeJob = async (jobName: string, body: JobBody): Promise<void> => {
  const startedAt = Date.now()
  console.log(`[JobRunner] ${jobName} starting`)
  try {
    await body()
    console.log(`[JobRunner] ${jobName} finished in ${Date.now() - startedAt}ms`)
  } catch (error) {
    console.error(
      `[JobRunner] ${jobName} failed after ${Date.now() - startedAt}ms`,
      error
    )
  }
}

/**
 * Runs jobs one at a time on a single shared queue; skips a job already queued or running.
 */
export const runQueuedJob = (jobName: string, body: JobBody): Promise<void> => {
  const entry = getEntry(jobName)
  if (entry.active) {
    console.log(`[JobRunner] ${jobName} skipped: already queued or running`)
    return Promise.resolve()
  }

  entry.active = true
  const run = queueTail.then(() => executeJob(jobName, body))
  queueTail = run

  return run.finally(() => {
    entry.active = false
  })
}

/**
 * Like runQueuedJob, but outside the shared queue, for jobs whose runtime
 * isn't dominated by database work.
 */
export const runStandaloneJob = (
  jobName: string,
  body: JobBody
): Promise<void> => {
  const entry = getEntry(jobName)
  if (entry.active) {
    console.log(`[JobRunner] ${jobName} skipped: already running`)
    return Promise.resolve()
  }

  entry.active = true

  return executeJob(jobName, body).finally(() => {
    entry.active = false
  })
}
