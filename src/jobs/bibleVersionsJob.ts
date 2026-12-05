import cron, { ScheduledTask } from 'node-cron';
import { config } from '../config/env';
import { reconcileBibleVersionCatalog } from '../modules/bible/bible.service';
import { runQueuedJob } from './jobRunner';

const BIBLE_VERSIONS_CRON_EXPRESSION = config.jobs.bibleVersionsCron; // default daily
const JOB_NAME = 'BibleVersionsJob';

const runBibleVersionsJob = async (): Promise<void> => {
  // eslint-disable-next-line no-console
  console.log(`[${JOB_NAME}] Starting sync`);

  const { created, updated, deactivated, reassignedUsers } = await reconcileBibleVersionCatalog();
  // eslint-disable-next-line no-console
  console.log(
    `[${JOB_NAME}] Reconciliation finished: ${created} created, ${updated} updated, ${deactivated} deactivated, ${reassignedUsers} users reassigned`,
  );
};

export const syncBibleVersionsOnce = async (): Promise<void> => {
  await runQueuedJob(JOB_NAME, runBibleVersionsJob);
};

export const registerBibleVersionsJob = (): ScheduledTask => {
  // eslint-disable-next-line no-console
  console.log(`[${JOB_NAME}] Registering cron at "${BIBLE_VERSIONS_CRON_EXPRESSION}" (UTC)`);

  return cron.schedule(
    BIBLE_VERSIONS_CRON_EXPRESSION,
    () => {
      void runQueuedJob(JOB_NAME, runBibleVersionsJob);
    },
    { timezone: 'UTC' },
  );
};
