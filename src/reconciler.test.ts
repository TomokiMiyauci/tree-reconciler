import { describe, expect, test } from "bun:test";
import { Branch } from "./tree.ts";
import { Reconciler, execute, rootOperations } from "./reconciler.ts";
import type { Host } from "./host.ts";
import type { Anchor, StructOp } from "./script.ts";
import type { Counterparts } from "./relation.ts";

type Call =
  | { kind: "adopt"; prev: Branch; next: Branch }
  | { kind: "create"; node: Branch; at: Anchor }
  | { kind: "move"; node: Branch; to: Anchor }
  | { kind: "remove"; node: Branch };

function createHost() {
  const calls: Call[] = [];

  const host: Host = {
    adopt(prev, next) {
      calls.push({ kind: "adopt", prev, next });
    },
    create(node, at) {
      calls.push({ kind: "create", node, at });
    },
    move(node, to) {
      calls.push({ kind: "move", node, to });
    },
    remove(node) {
      calls.push({ kind: "remove", node });
    },
  };

  return { host, calls };
}

const branch = (key: string, ...children: Branch[]) => Branch.of(key, children);

describe("rootOperations", () => {
  test("null → null", () => {
    expect(rootOperations({ prev: null, next: null })).toEqual([]);
  });

  test("null → root", () => {
    const next = branch("A");

    expect(rootOperations({ prev: null, next })).toEqual([
      {
        kind: "create",
        node: next,
        at: { parent: null, before: null },
      },
    ]);
  });

  test("root → null", () => {
    const prev = branch("A");

    expect(rootOperations({ prev, next: null })).toEqual([
      { kind: "remove", node: prev },
    ]);
  });

  test("root → another root", () => {
    const prev = branch("A");
    const next = branch("B");

    expect(rootOperations({ prev, next })).toEqual([
      { kind: "remove", node: prev },
      {
        kind: "create",
        node: next,
        at: { parent: null, before: null },
      },
    ]);
  });
});

describe("execute", () => {
  test("adopts counterparts before structural operations", () => {
    const { host, calls } = createHost();

    const prev = branch("A");
    const next = branch("A");

    const counterparts: Counterparts = new Map([[next, prev]]);

    const ops = [
      {
        kind: "create",
        node: branch("B"),
        at: { parent: null, before: null },
      },
    ] satisfies StructOp[];

    execute(host, counterparts, ops);

    expect(calls).toEqual([
      { kind: "adopt", prev, next },
      {
        kind: "create",
        node: ops[0].node,
        at: ops[0].at,
      },
    ]);
  });

  test("executes create", () => {
    const { host, calls } = createHost();
    const node = branch("A");
    const at = { parent: null, before: null };

    execute(host, null, [{ kind: "create", node, at }]);

    expect(calls).toEqual([{ kind: "create", node, at }]);
  });

  test("executes move", () => {
    const { host, calls } = createHost();
    const node = branch("A");
    const to = { parent: null, before: null };

    execute(host, null, [{ kind: "move", node, to }]);

    expect(calls).toEqual([{ kind: "move", node, to }]);
  });

  test("executes remove", () => {
    const { host, calls } = createHost();
    const node = branch("A");

    execute(host, null, [{ kind: "remove", node }]);

    expect(calls).toEqual([{ kind: "remove", node }]);
  });

  test("does nothing without counterparts or operations", () => {
    const { host, calls } = createHost();

    execute(host, null, []);

    expect(calls).toEqual([]);
  });
});

describe("Reconciler", () => {
  test("creates the initial root", () => {
    const { host, calls } = createHost();
    const reconciler = new Reconciler(host);
    const a = branch("A");

    reconciler.update(a);

    expect(calls).toEqual([
      {
        kind: "create",
        node: a,
        at: { parent: null, before: null },
      },
    ]);
  });

  test("replaces an unmatched root", () => {
    const { host, calls } = createHost();
    const reconciler = new Reconciler(host);
    const prev = branch("A");
    const next = branch("B");

    reconciler.update(prev);
    calls.length = 0;

    reconciler.update(next);

    expect(calls).toEqual([
      { kind: "remove", node: prev },
      {
        kind: "create",
        node: next,
        at: { parent: null, before: null },
      },
    ]);
  });

  test("adopts a corresponding root", () => {
    const { host, calls } = createHost();
    const reconciler = new Reconciler(host);
    const prev = branch("A");
    const next = branch("A");

    reconciler.update(prev);
    calls.length = 0;

    reconciler.update(next);

    expect(calls).toEqual([{ kind: "adopt", prev, next }]);
  });

  test("clears the current root", () => {
    const { host, calls } = createHost();
    const reconciler = new Reconciler(host);
    const a = branch("A");

    reconciler.update(a);
    calls.length = 0;

    reconciler.clear();

    expect(calls).toEqual([{ kind: "remove", node: a }]);
  });

  test("does nothing when already clear", () => {
    const { host, calls } = createHost();
    const reconciler = new Reconciler(host);

    reconciler.clear();

    expect(calls).toEqual([]);
  });

  test("can update after clearing", () => {
    const { host, calls } = createHost();
    const reconciler = new Reconciler(host);
    const a = branch("A");
    const b = branch("B");

    reconciler.update(a);
    reconciler.clear();
    calls.length = 0;

    reconciler.update(b);

    expect(calls).toEqual([
      {
        kind: "create",
        node: b,
        at: { parent: null, before: null },
      },
    ]);
  });

  test("can clear repeatedly", () => {
    const { host, calls } = createHost();
    const reconciler = new Reconciler(host);
    const a = branch("A");

    reconciler.update(a);
    reconciler.clear();
    calls.length = 0;

    reconciler.clear();

    expect(calls).toEqual([]);
  });

  test("uses the immediately previous tree for subsequent updates", () => {
    const { host, calls } = createHost();
    const reconciler = new Reconciler(host);

    const a = branch("A");
    const b = branch("A");
    const c = branch("A");

    reconciler.update(a);
    reconciler.update(b);
    calls.length = 0;

    reconciler.update(c);

    expect(calls).toEqual([{ kind: "adopt", prev: b, next: c }]);
  });
});
