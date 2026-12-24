// Manual Drive sync shows one conflict at a time. Resolved conflicts stay in the list (the dialog reads
// "Conflict N of M"), so the next one has to be found by position. The old lookup, "the first conflict
// that isn't the current one", sent the person back and forth between the first two forever.
import { nextConflict } from "../../src/features/drive/services/conflict-queue";

describe("Drive sync conflict queue", () => {
  const a = { entityId: "a" };
  const b = { entityId: "b" };
  const c = { entityId: "c" };

  it("walks every conflict once, in order, and then ends", () => {
    const queue = [a, b, c];
    expect(nextConflict(queue, a)).to.equal(b);
    expect(nextConflict(queue, b)).to.equal(c);
    expect(nextConflict(queue, c)).to.equal(undefined);
  });

  it("never returns to an earlier conflict (the loop between the first two)", () => {
    const queue = [a, b];
    expect(nextConflict(queue, a)).to.equal(b);
    expect(nextConflict(queue, b), "after the second, the sync must finish").to.equal(undefined);
  });

  it("ends after a single conflict", () => {
    expect(nextConflict([a], a)).to.equal(undefined);
  });

  it("ends when the conflict is not in the list", () => {
    expect(nextConflict([a, b], c)).to.equal(undefined);
    expect(nextConflict([], a)).to.equal(undefined);
  });

  it("finds the same conflict by identity, even when two have equal contents", () => {
    const first = { entityId: "same" };
    const second = { entityId: "same" };
    expect(nextConflict([first, second], first)).to.equal(second);
    expect(nextConflict([first, second], second)).to.equal(undefined);
  });
});
