import { Worker } from '@temporalio/worker';
import * as activities from './activities';
import { TASK_QUEUE } from './types';

Worker.create({ workflowsPath: require.resolve('./workflows'), activities, taskQueue: TASK_QUEUE })
  .then((w) => w.run())
  .catch((e) => { console.error(e); process.exit(1); });
