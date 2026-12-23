import api from '../config/api';

let pendingRequest;

export function getSkills() {
  if (!pendingRequest) {
    pendingRequest = api.get('/skills').finally(() => {
      pendingRequest = undefined;
    });
  }
  return pendingRequest;
}
