import type { Anchor } from "./script.ts";
import type { Branch } from "./tree.ts";

/**
 * Provides host operations for applying structural changes to a tree.
 */
export interface Host {
  /**
   * Notifies the host that two branches correspond to each other.
   *
   * @param prev The corresponding Branch in the Current Tree.
   * @param next The corresponding Branch in the Next Tree.
   */
  adopt(prev: Branch, next: Branch): void;

  /**
   * Creates a host entity for a Branch in the Next Tree and inserts it
   * at the specified position.
   *
   * @param next The Branch in the Next Tree to create.
   * @param at The position in the Next Tree where the Branch should be inserted.
   */
  create(next: Branch, at: Anchor): void;

  /**
   * Moves an existing host entity to the specified position in the Next Tree.
   *
   * @param next The Branch in the Next Tree to move.
   * @param to The destination position in the Next Tree.
   */
  move(next: Branch, to: Anchor): void;

  /**
   * Removes the host entity associated with a Branch in the Current Tree.
   *
   * @param prev The Branch in the Current Tree to remove.
   */
  remove(prev: Branch): void;
}
