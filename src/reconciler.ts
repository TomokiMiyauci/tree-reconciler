import type { Branch } from "./tree.ts";
import { script, type StructOp } from "./script.ts";
import { relate, type Counterparts } from "./relation.ts";
import { type Host } from "./host.ts";

/**
 * Reconciles the host structure with a desired tree.
 *
 * The reconciler retains the previously submitted tree and uses it
 * as the basis for subsequent updates.
 */
export class Reconciler {
  readonly #host: Host;
  #current: Branch | null = null;

  /**
   * Creates a reconciler for the given host.
   *
   * @param host The host used to apply structural operations.
   */
  constructor(host: Host) {
    this.#host = host;
  }

  /**
   * Updates the host structure to match the desired tree.
   *
   * Corresponding branches are reused where possible, preserving
   * their associated host nodes.
   *
   * @param next The desired tree.
   */
  update(next: Branch): void {
    const prev = this.#current;

    if (prev) {
      const matching = relate(prev, next);
      const operations = script(matching, prev, next);

      execute(this.#host, matching, operations);
    } else {
      const operations = rootOperations({ prev, next });

      execute(this.#host, null, operations);
    }

    this.#current = next;
  }

  /**
   * Clears the host structure and resets the reconciler.
   *
   * Has no effect if the host is already empty.
   */
  clear(): void {
    const next = null;
    const prev = this.#current;
    const operations = rootOperations({ prev, next });

    execute(this.#host, null, operations);

    this.#current = next;
  }
}

export function execute(
  host: Host,
  counterparts: Counterparts | null,
  ops: readonly StructOp[],
): void {
  if (counterparts) {
    for (const [next, prev] of counterparts) host.adopt(prev, next);
  }

  for (const op of ops) {
    switch (op.kind) {
      case "create":
        host.create(op.node, op.at);
        break;
      case "move":
        host.move(op.node, op.to);
        break;
      case "remove":
        host.remove(op.node);
        break;
    }
  }
}

/**
 * Generates structural operations for a transition between two root states.
 *
 * Removes the previous root, if present, and creates the next root, if present.
 *
 * @param pair The previous and next root states.
 * @returns The structural operations required for the transition.
 */
export type RootPair = {
  /** The previous root, or `null` if no root exists. */
  readonly prev: Branch | null;
  /** The next root, or `null` if no root will exist. */
  readonly next: Branch | null;
};

/**
 * Generates structural operations for a transition between two root states.
 *
 * @param pair The previous and next root states.
 * @returns The structural operations required for the transition.
 */
export function rootOperations(pair: RootPair): StructOp[] {
  const { prev, next } = pair;
  const operations: StructOp[] = [];

  if (prev) operations.push({ kind: "remove", node: prev });

  if (next)
    operations.push({
      kind: "create",
      node: next,
      at: { before: null, parent: null },
    });

  return operations;
}
