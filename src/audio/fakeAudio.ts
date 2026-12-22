/** Just enough of a Web Audio graph for tests to tell what can be heard, and when. */
export class FakeNode {
  readonly outputs = new Set<FakeNode>();
  readonly gain = {
    value: 1,
    setValueAtTime: () => {},
    linearRampToValueAtTime: () => {},
    exponentialRampToValueAtTime: () => {},
  };
  readonly frequency = {
    setValueAtTime: (hz: number) => {
      this.hz ??= hz;
    },
    exponentialRampToValueAtTime: () => {},
  };
  type = '';
  buffer: unknown = null;
  /** The pitch it starts at, and when it starts, for a source that has been started. */
  hz: number | null = null;
  startedAt: number | null = null;
  connect(node: FakeNode): void {
    this.outputs.add(node);
  }
  disconnect(): void {
    this.outputs.clear();
  }
  setPeriodicWave(): void {}
  start(at: number): void {
    this.startedAt = at;
  }
  stop(): void {}
}

export class FakeContext {
  static last: FakeContext | null = null;
  readonly state = 'running';
  currentTime = 0;
  readonly sampleRate = 8000;
  readonly destination = new FakeNode();
  readonly sources: FakeNode[] = [];
  constructor() {
    FakeContext.last = this;
  }
  createGain(): FakeNode {
    return new FakeNode();
  }
  createBiquadFilter(): FakeNode {
    return new FakeNode();
  }
  createPeriodicWave(): object {
    return {};
  }
  createOscillator(): FakeNode {
    return this.source();
  }
  createBufferSource(): FakeNode {
    return this.source();
  }
  createBuffer(_channels: number, length: number): { getChannelData: () => Float32Array } {
    return { getChannelData: () => new Float32Array(length) };
  }
  resume(): Promise<void> {
    return Promise.resolve();
  }
  close(): Promise<void> {
    return Promise.resolve();
  }
  private source(): FakeNode {
    const node = new FakeNode();
    this.sources.push(node);
    return node;
  }
}

function reaches(node: FakeNode, target: FakeNode): boolean {
  return node === target || [...node.outputs].some((next) => reaches(next, target));
}

/** The sources started so far that are still wired to the speakers. */
export function audible(ctx: FakeContext): FakeNode[] {
  return ctx.sources.filter((source) => reaches(source, ctx.destination));
}
