import { handleWorkspace } from '../server/workspace.ts';

export default {
  fetch(request: Request) {
    return handleWorkspace(request);
  },
};
