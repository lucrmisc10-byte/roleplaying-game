// The only error type that carries meaning between modules.
// It holds a short code, never a raw reply, so nothing private can reach the screen or the console.
export class GameError extends Error {
  constructor(kind) {
    super(kind);
    this.name = 'GameError';
    this.kind = kind;
  }
}
