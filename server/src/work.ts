/** What the program is doing for its callers, so that it is not ended in the middle of it (docs/SPEC.md, "Installing and
    running"). An agent stays connected for days, so its calls count and its connection does not. */
export class Work {
  readonly #now: () => number;
  #running = 0;
  #ended = 0;
  #last: number;

  constructor(now: () => number) {
    this.#now = now;
    this.#last = now();
  }

  /** Does something for a caller; it counts until it has ended. */
  async during<T>(task: () => Promise<T>): Promise<T> {
    this.#running += 1;
    try {
      return await task();
    } finally {
      this.#running -= 1;
      this.#ended += 1;
      this.#last = this.#now();
    }
  }

  /** The whole seconds since the last of it ended, or since the start; 0 while any runs. */
  quiet(): number {
    return this.#running ? 0 : Math.max(0, Math.floor((this.#now() - this.#last) / 1000));
  }

  /** Waits until nothing runs and nothing has ended for a moment: what has just come in gets its turn, and the last
      answer leaves. No longer than `atMost`. */
  async settled(atMost: number): Promise<void> {
    const until = Date.now() + atMost;
    let ended: number;
    do {
      ended = this.#ended;
      await new Promise((done) => setTimeout(done, 100));
    } while ((this.#running || ended !== this.#ended) && Date.now() < until);
  }
}
