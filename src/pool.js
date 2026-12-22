import Work from './work.worker.js?worker&inline';

/** Races, bouts and bodies are counted on the other cores, one task at a time, because some end at once and some are long. */
export class Pool {
  constructor() {
    this.idle = Array.from({ length: Math.min(10, Math.max(1, (navigator.hardwareConcurrency || 4) - 2)) }, () => new Work());
    this.queue = []; this.jobs = new Map(); this.last = 0;
    for (const w of this.idle) w.onmessage = ({ data: { job, i, out } }) => {
      const j = this.jobs.get(job);
      j.out[i] = out;
      if (!--j.left) { this.jobs.delete(job); j.done(j.out); }
      this.idle.push(w); this.feed();
    };
  }
  feed() { while (this.idle.length && this.queue.length) this.idle.pop().postMessage(this.queue.shift()); }
  all(tasks) {
    if (!tasks.length) return Promise.resolve([]);
    return new Promise(done => {
      const job = ++this.last;
      this.jobs.set(job, { out: new Array(tasks.length), left: tasks.length, done });
      tasks.forEach((task, i) => this.queue.push({ job, i, ...task }));
      this.feed();
    });
  }
}
