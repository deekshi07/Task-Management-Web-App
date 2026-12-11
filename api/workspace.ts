import { handleWorkspace } from '../server/workspace.js';

export default {
  async fetch(request: Request) {
    return handleWorkspace(request);
  },
};
