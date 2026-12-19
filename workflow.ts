export type Role = 'Manager' | 'Technician' | 'Finance' | 'Owner';
export type Stage = 'Estimate' | 'Assign' | 'In workshop' | 'Quality check' | 'Invoice' | 'Payment' | 'Delivery' | 'Completed';
export type Department = 'Detailing Centre' | 'Car Wash';
export type Job = {
  id: number; remoteId?: string; remoteVersion?: number; vehicle: string; plate: string; scope: string; department: Department;
  stage: Stage; estimate?: number; technician?: string; done: number; photos?: string[];
};
export const tasks = (job: Job) => job.department === 'Car Wash'
  ? ['Pre-rinse', 'Wash exterior', 'Dry and inspect']
  : ['Inspect and prepare surfaces', 'Complete approved detailing scope', 'Inspect finish and hand off'];
export const normalizePlate = (plate: string) => plate.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const nextId = (jobs: Job[]) => Math.max(1010, ...jobs.map(job => job.id)) + 1;
export const owner: Record<Stage, Role | null> = {
  Estimate: 'Manager', Assign: 'Manager', 'In workshop': 'Technician', 'Quality check': 'Manager',
  Invoice: 'Finance', Payment: 'Finance', Delivery: 'Manager', Completed: null,
};
const next: Partial<Record<Stage, Stage>> = {
  Estimate: 'Assign', Assign: 'In workshop', 'Quality check': 'Invoice', Invoice: 'Payment',
  Payment: 'Delivery', Delivery: 'Completed',
};
export function advance(job: Job, role: Role, input: { estimate?: number; technician?: string } = {}): Job {
  if (owner[job.stage] !== role) return job;
  if (job.stage === 'Estimate' && (!Number.isSafeInteger(input.estimate) || (input.estimate ?? 0) <= 0)) return job;
  if (job.stage === 'Assign' && (!job.estimate || !input.technician?.trim())) return job;
  if (job.stage === 'In workshop') {
    const done = Math.min(job.done + 1, tasks(job).length);
    return { ...job, done, stage: done === tasks(job).length ? 'Quality check' : job.stage };
  }
  return { ...job, ...input, stage: next[job.stage] ?? job.stage };
}
const history: [string, string, Stage][] = [
  ['Hyundai i20', 'KL 07 AK 3412', 'Completed'], ['Honda City', 'KL 07 BM 4312', 'Completed'],
  ['Maruti Baleno', 'KL 07 CP 2981', 'Completed'], ['Kia Seltos', 'KL 07 DV 1128', 'Completed'],
  ['Toyota Glanza', 'KL 07 ER 3021', 'Completed'], ['Renault Kiger', 'KL 07 FL 8891', 'Completed'],
  ['BMW 330i', 'KL 07 GR 2716', 'In workshop'], ['Tata Nexon', 'KL 07 HS 5142', 'Quality check'],
  ['Volkswagen Virtus', 'KL 07 JT 3308', 'In workshop'], ['MG Hector', 'KL 07 KU 4406', 'Estimate'],
];
export const initialJobs: Job[] = history.map(([vehicle, plate, stage], index) => ({
  id: 1001 + index, vehicle, plate, stage, department: 'Detailing Centre', scope: 'Exterior detailing',
  done: stage === 'Completed' || stage === 'Quality check' ? 3 : stage === 'In workshop' ? 1 : 0,
  ...(stage !== 'Estimate' ? { estimate: 4500, technician: 'Meera' } : {}),
}));

