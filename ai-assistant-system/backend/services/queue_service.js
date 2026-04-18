// ================================================
// QUEUE SERVICE - Asynchronous job processing
// ================================================

const logger = require("../utils/logger");
const { v4: uuid } = require("uuid");

class QueueService {
  constructor(options = {}) {
    this.queues = new Map(); // queue name -> job array
    this.processing = new Map(); // jobId -> processing handler
    this.results = new Map(); // jobId -> result
    this.maxRetries = options.maxRetries || 3;
    this.processingTimeout = options.processingTimeout || 30000;
    this.maxQueueSize = options.maxQueueSize || 10000;
  }

  /**
   * Create or get queue
   */
  getQueue(name) {
    if (!this.queues.has(name)) {
      this.queues.set(name, []);
    }
    return this.queues.get(name);
  }

  /**
   * Enqueue job
   */
  enqueue(queueName, payload, options = {}) {
    const queue = this.getQueue(queueName);

    if (queue.length >= this.maxQueueSize) {
      throw new Error(`Queue ${queueName} is full`);
    }

    const job = {
      id: uuid(),
      queueName,
      payload,
      status: "pending",
      retries: 0,
      maxRetries: options.maxRetries || this.maxRetries,
      createdAt: Date.now(),
      priority: options.priority || 0,
      delay: options.delay || 0
    };

    queue.push(job);

    // Sort by priority (higher first) and creation time
    queue.sort((a, b) => {
      if (a.priority !== b.priority) return b.priority - a.priority;
      return a.createdAt - b.createdAt;
    });

    logger.info("Job enqueued", { jobId: job.id, queue: queueName });

    return job.id;
  }

  /**
   * Dequeue job
   */
  dequeue(queueName) {
    const queue = this.getQueue(queueName);
    const now = Date.now();

    // Find first job that's not delayed
    for (let i = 0; i < queue.length; i++) {
      const job = queue[i];
      if (job.createdAt + job.delay <= now) {
        queue.splice(i, 1);
        job.status = "processing";
        job.startedAt = now;
        return job;
      }
    }

    return null;
  }

  /**
   * Process queue with handler
   */
  async process(queueName, handler, concurrency = 1) {
    const activeJobs = [];

    const worker = async () => {
      while (true) {
        const job = this.dequeue(queueName);
        if (!job) {
          if (activeJobs.length === 0) break;
          await new Promise(r => setTimeout(r, 100));
          continue;
        }

        activeJobs.push(job.id);

        try {
          logger.info("Processing job", { jobId: job.id });

          const timeout = new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Job timeout")), this.processingTimeout)
          );

          const result = await Promise.race([handler(job), timeout]);

          job.status = "completed";
          job.result = result;
          job.completedAt = Date.now();

          this.results.set(job.id, result);

          logger.info("Job completed", { jobId: job.id });
        } catch (error) {
          job.retries++;

          if (job.retries < job.maxRetries) {
            job.status = "pending";
            job.error = error.message;
            job.delay = Math.pow(2, job.retries) * 1000; // Exponential backoff

            const queue = this.getQueue(queueName);
            queue.push(job);

            logger.warn("Job failed, retrying", {
              jobId: job.id,
              retry: job.retries,
              delayMs: job.delay
            });
          } else {
            job.status = "failed";
            job.error = error.message;
            job.failedAt = Date.now();

            logger.error("Job failed permanently", {
              jobId: job.id,
              error: error.message
            });
          }
        }

        activeJobs.splice(activeJobs.indexOf(job.id), 1);
      }
    };

    // Start concurrent workers
    const workers = [];
    for (let i = 0; i < concurrency; i++) {
      workers.push(worker());
    }

    await Promise.all(workers);
  }

  /**
   * Get job status
   */
  getJobStatus(jobId) {
    if (this.results.has(jobId)) {
      return {
        status: "completed",
        result: this.results.get(jobId)
      };
    }

    for (const queue of this.queues.values()) {
      for (const job of queue) {
        if (job.id === jobId) {
          return {
            status: job.status,
            retries: job.retries,
            maxRetries: job.maxRetries,
            createdAt: job.createdAt,
            error: job.error
          };
        }
      }
    }

    return null;
  }

  /**
   * Get queue stats
   */
  getQueueStats(queueName) {
    const queue = this.getQueue(queueName);

    const stats = {
      size: queue.length,
      pending: 0,
      processing: 0,
      completed: 0,
      failed: 0
    };

    for (const job of queue) {
      stats[job.status]++;
    }

    return stats;
  }

  /**
   * Clear queue
   */
  clearQueue(queueName) {
    this.queues.delete(queueName);
    logger.info("Queue cleared", { queue: queueName });
  }

  /**
   * Get all stats
   */
  getAllStats() {
    const stats = {};

    for (const [queueName] of this.queues.entries()) {
      stats[queueName] = this.getQueueStats(queueName);
    }

    return stats;
  }
}

module.exports = QueueService;
