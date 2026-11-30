import { HttpException, HttpStatus } from '@nestjs/common';

const windowMs = 60000;
const maxAttempts = 5;
const maxKeys = 2048;
const maxConcurrent = 4;

export class CredentialAttempts {
  private readonly attempts = new Map<string, { until: number; count: number }>();
  private concurrent = 0;

  async run<T>(operation: () => Promise<T>, key?: string): Promise<T> {
    if (this.concurrent >= maxConcurrent) unavailable();
    if (key !== undefined) this.record(key);
    this.concurrent++;
    try {
      return await operation();
    } finally {
      this.concurrent--;
    }
  }

  private record(key: string): void {
    const now = Date.now();
    const existing = this.attempts.get(key);
    if (existing && existing.until > now) {
      if (existing.count >= maxAttempts) unavailable();
      existing.count++;
      return;
    }
    if (this.attempts.size >= maxKeys) {
      for (const [id, attempt] of this.attempts) {
        if (attempt.until <= now) this.attempts.delete(id);
      }
      if (this.attempts.size >= maxKeys) unavailable();
    }
    this.attempts.set(key, { until: now + windowMs, count: 1 });
  }
}

function unavailable(): never {
  throw new HttpException('Intenta de nuevo más tarde', HttpStatus.TOO_MANY_REQUESTS);
}
