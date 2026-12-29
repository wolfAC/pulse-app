import { typedDb } from "../../src/db/dexie";
import { backupWorker } from "../../src/features/drive/workers/backup.worker";
import { importWorker } from "../../src/features/drive/workers/import.worker";
import { syncWorker } from "../../src/features/drive/workers/sync.worker";
import { aiMemoryRepo } from "../../src/repositories/aiMemoryRepo";
import { clearIDB, createAndLoginUser } from "../support/constants";

const testUser = { email: "memory-test@example.com", name: "Memory Tester", pin: "123456" };

const seed = (extra: Partial<Parameters<typeof aiMemoryRepo.upsert>[0]> = {}) =>
  aiMemoryRepo.upsert({
    userEmail: testUser.email,
    kind: "category_rule",
    subject: "Swiggy",
    content: "Food",
    ...extra,
  });

describe("Assistant memory: data layer and sync", () => {
  beforeEach(() => {
    cy.visit("/login");
    clearIDB();
    cy.reload();
  });

  it("upserts without duplicates, normalises the subject and soft-deletes", () => {
    cy.wrap(null).then(async () => {
      const first = await seed({ subject: "  SWIGGY  " });
      const second = await seed({ subject: "swiggy", content: "Dining" });
      expect(second).to.equal(first);

      const entries = await aiMemoryRepo.getAll(testUser.email);
      expect(entries).to.have.length(1);
      expect(entries[0].content).to.equal("Dining");
      expect(entries[0].subject).to.equal("swiggy");

      await aiMemoryRepo.remove(first);
      expect(await aiMemoryRepo.getAll(testUser.email)).to.have.length(0);
      // The tombstone stays in the table so the deletion can sync.
      const row = await typedDb.aiMemory.get(first);
      expect(row?.deleted).to.equal(true);

      // Saving the same subject again brings it back.
      await seed({ content: "Food" });
      expect(await aiMemoryRepo.getAll(testUser.email)).to.have.length(1);
    });
  });

  it("rejects empty content, ignores expired entries and clears only this user", () => {
    cy.wrap(null).then(async () => {
      let message = "";
      try {
        await seed({ content: "   " });
      } catch (e) {
        message = (e as Error).message;
      }
      expect(message).to.contain("content");

      await seed({ subject: "old rule", expiresAt: Date.now() - 1000 });
      await seed({ subject: "live rule" });
      await seed({ userEmail: "other@example.com", subject: "theirs" });
      expect((await aiMemoryRepo.getAll(testUser.email)).map((e) => e.subject)).to.deep.equal(["live rule"]);

      // Clearing forgets everything for this user, expired rows included.
      expect(await aiMemoryRepo.clearAll(testUser.email)).to.equal(2);
      expect(await aiMemoryRepo.getAll(testUser.email)).to.have.length(0);
      expect(await aiMemoryRepo.getAll("other@example.com")).to.have.length(1);
    });
  });

  it("includes memory in a backup and restores it, tombstones included", () => {
    cy.wrap(null).then(async () => {
      const keep = await seed({ subject: "keep" });
      const gone = await seed({ subject: "gone" });
      await aiMemoryRepo.remove(gone);

      const backup = await backupWorker.createBackup("device-a", 0);
      expect(backup.data.aiMemory.map((r) => r.id).sort()).to.deep.equal([gone, keep].sort());

      await typedDb.aiMemory.clear();
      await importWorker.restoreBackup(backup);

      const live = await aiMemoryRepo.getAll(testUser.email);
      expect(live.map((e) => e.id)).to.deep.equal([keep]);
      expect((await typedDb.aiMemory.get(gone))?.deleted).to.equal(true);
    });
  });

  it("does not wipe memory when restoring a backup that predates the table", () => {
    cy.wrap(null).then(async () => {
      await seed({ subject: "keep me" });
      const backup = await backupWorker.createBackup("device-a", 0);
      delete backup.data.aiMemory;

      await importWorker.restoreBackup(backup);
      expect(await aiMemoryRepo.getAll(testUser.email)).to.have.length(1);
    });
  });

  it("merges with a remote backup that has no aiMemory key without failing", () => {
    cy.wrap(null).then(async () => {
      await seed({ subject: "local only" });
      const local = (await backupWorker.createBackup("device-a", 0)).data;
      const remote = (await backupWorker.createBackup("device-b", 0)).data;
      delete remote.aiMemory;
      await typedDb.aiMemory.clear();

      const result = await syncWorker.mergeSync(local, remote, 0);
      expect(result.mergedData.aiMemory).to.have.length(1);
      expect(result.conflicts).to.have.length(0);
    });
  });

  it("propagates a deletion and de-duplicates the same rule created on two devices", () => {
    cy.wrap(null).then(async () => {
      const base = {
        userEmail: testUser.email,
        kind: "category_rule" as const,
        subject: "zomato",
        memoryKey: `${testUser.email}|category_rule|zomato`,
        content: "Food",
        createdAt: 100,
        sourceDevice: "web",
        syncVersion: 1,
      };
      const local = { ...base, id: "local-1", updatedAt: 200, deleted: false };
      const remote = { ...base, id: "remote-1", updatedAt: 300, deleted: true, deletedAt: 300 };

      const merged = await syncWorker.mergeSync(
        { aiMemory: [local] },
        { aiMemory: [remote] },
        250,
      );
      // Same memoryKey on both devices: one survivor, and it is the newer (deleted) one.
      expect(merged.mergedData.aiMemory).to.have.length(1);
      expect(merged.mergedData.aiMemory[0].deleted).to.equal(true);
    });
  });
});

describe("Assistant memory: settings screen", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
  });

  it("offers Premium for the model and voice, and shows the rules once there are some", () => {
    cy.visit("/settings");
    cy.contains("h2", "Assistant").should("exist");
    cy.get('[data-cy="assistant-settings-menu"]').should("not.exist");
    cy.get('[data-cy="assistant-settings-upgrade"]').click();
    cy.contains("Unlock everything Zenso can do").should("be.visible");

    cy.wrap(null).then(() => seed());
    cy.visit("/settings");
    cy.get('[data-cy="assistant-settings-upgrade"]').should("exist");
    cy.get('[data-cy="assistant-settings-summary"]').should("have.text", "1 rule");
  });

  it("lists, edits, deletes and clears memory with feedback", () => {
    cy.wrap(null).then(async () => {
      await seed();
      await seed({ kind: "preference", subject: "answer length", content: "short" });
    });
    cy.visit("/settings/assistant?tab=rules");

    cy.contains("h2", "Rules").should("exist");
    // Category rules sit behind a menu row and are edited on their own screen.
    cy.get('[data-cy="memory-entry"]').should("have.length", 1);
    cy.get('[data-cy="rules-category-menu"]').click();
    cy.get('[data-cy="category-rule"]').within(() => {
      cy.get('[data-cy="category-rule-edit"]').click();
    });
    cy.get('[data-cy="category-rule-input"]').clear().type("Dining{enter}");
    cy.get('[data-cy="category-rule-category"]').should("have.text", "Dining");
    cy.contains("Category updated").should("be.visible");
    cy.get('[data-cy="category-rules-back"]').click();

    cy.get('[data-cy="memory-entry"][data-cy-kind="preference"] [data-cy="memory-edit"]').click();
    cy.get('[data-cy="memory-delete"]').click();
    cy.contains("Memory removed").should("be.visible");
    cy.get('[data-cy="memory-entry"]').should("have.length", 0);
    cy.get('[data-cy="rules-category-count"]').should("have.text", "1"); // the category rule stays

    cy.get('[data-cy="memory-clear"]').click();
    cy.get('[data-cy="memory-clear-confirm"]').click();
    cy.contains("Memory cleared").should("be.visible");
    cy.get('[data-cy="memory-entry"]').should("have.length", 0);
    cy.get('[data-cy="rules-category-count"]').should("have.text", "0");
  });
});
