import type { HostLease, PlayerRequest, RequestDecision, Unsubscribe } from './types';
import { FirebaseGameRepository } from './repository';

export type RequestHandler = (request: PlayerRequest) => Promise<RequestDecision> | RequestDecision;

/**
 * Serial host-side inbox. Firebase delivers existing child_added results in query
 * order; the small batching window establishes a deterministic tie-break for
 * requests received together. Processed markers make restarts idempotent.
 */
export class OrderedRequestProcessor {
  private readonly repository: FirebaseGameRepository;
  private readonly gameId: string;
  private lease: HostLease;
  private readonly handler: RequestHandler;
  private readonly queue = new Map<string, PlayerRequest>();
  private unsubscribe?: Unsubscribe;
  private timer?: ReturnType<typeof setTimeout>;
  private running = false;
  private stopped = false;

  constructor(repository: FirebaseGameRepository, gameId: string, lease: HostLease, handler: RequestHandler) {
    this.repository = repository;
    this.gameId = gameId;
    this.lease = lease;
    this.handler = handler;
  }

  start(): void {
    if (this.unsubscribe !== undefined) return;
    this.stopped = false;
    this.unsubscribe = this.repository.subscribeHostRequests(this.gameId, (request) => {
      if (request.status !== 'pending' || request.expiresAt <= Date.now()) return;
      this.queue.set(request.id, request);
      this.schedule();
    });
  }

  stop(): void {
    this.stopped = true;
    this.unsubscribe?.();
    this.unsubscribe = undefined;
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
    this.queue.clear();
  }

  replaceLease(lease: HostLease): void {
    this.lease = lease;
  }

  private schedule(): void {
    if (this.timer !== undefined || this.running || this.stopped) return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      void this.drain();
    }, 25);
  }

  private async drain(): Promise<void> {
    if (this.running || this.stopped) return;
    this.running = true;
    try {
      for (;;) {
        const requests = [...this.queue.values()].sort((a, b) =>
          a.createdAt - b.createdAt || a.clientSequence - b.clientSequence || a.id.localeCompare(b.id),
        );
        const request = requests[0];
        if (request === undefined) break;
        this.queue.delete(request.id);
        if (request.expiresAt <= Date.now()) continue;
        const decision = await this.handler(request);
        let committed = false;
        try {
          committed = await this.repository.commitRequest(this.gameId, { request, lease: this.lease, decision });
        } catch (error) {
          console.error(`Host request ${request.id} commit failed`, error);
          // A transient connection/rules failure must not leave a processor
          // subscribed but unable to retry the still-pending server request.
          this.stop();
          return;
        }
        if (!committed) {
          console.error(`Host request ${request.id} commit was aborted by the authoritative state`);
          // The renewal loop restarts the processor with the authoritative
          // lease. onChildAdded then replays any request that is still pending.
          this.stop();
          return;
        }
        decision.afterCommit?.();
      }
    } finally {
      this.running = false;
      if (this.queue.size > 0) this.schedule();
    }
  }
}
