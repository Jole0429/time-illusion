/** Suspend the input clock for a modal without changing the game's deadline rules. */
export class PresentationClock {
  private offset = 0;
  private pausedAt: number | null = null;

  constructor(private readonly wallTime: () => number) {}
  get paused() { return this.pausedAt !== null; }
  now() { return (this.pausedAt ?? this.wallTime()) - this.offset; }
  pause() { this.pausedAt ??= this.wallTime(); }
  resume() {
    if (this.pausedAt === null) return;
    this.offset += this.wallTime() - this.pausedAt;
    this.pausedAt = null;
  }
}
