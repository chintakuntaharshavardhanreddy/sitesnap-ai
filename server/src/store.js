const jobs = new Map();
let activeJobs = 0;

export function createJob(id, config) {
  const job = {
    id, config, status: 'queued', progress: 0,
    totalPages: 0, completedPages: 0, pages: [],
    errors: [], createdAt: new Date().toISOString()
  };
  jobs.set(id, job);
  return job;
}
export function getJob(id) { return jobs.get(id); }
export function updateJob(id, patch) {
  const job = jobs.get(id);
  if (job) Object.assign(job, patch, { updatedAt: new Date().toISOString() });
  return job;
}
export function acquireJobSlot(max) {
  if (activeJobs >= max) return false;
  activeJobs += 1;
  return true;
}
export function releaseJobSlot() { activeJobs = Math.max(0, activeJobs - 1); }
