export class GameLoop {
  private timer: NodeJS.Timeout | undefined;

  constructor(
    private readonly tick: () => void,
    private readonly tickRate: number,
    private readonly onError: (error: unknown) => void = console.error,
  ) {}

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      try {
        this.tick();
      } catch (error) {
        this.onError(error); // one broken room must not stop the server
      }
    }, 1000 / this.tickRate);
  }

  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }
}
