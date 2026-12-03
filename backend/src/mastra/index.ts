import { Mastra } from '@mastra/core';
import { aquabotAgent } from './aquabot-agent.js';

export const mastra = new Mastra({
  agents: {
    aquabotAgent,
  },
});