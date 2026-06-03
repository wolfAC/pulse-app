import { typedDb } from "@/db/dexie";
import { normalizeText } from "../validation/text";
import { generateTransactionDuplicateKey } from "../validation/duplicate-checks/transaction.validator";
import { generateHealthKey } from "../validation/duplicate-checks/health.validator";
import { generateWorkoutKey } from "../validation/duplicate-checks/workout.validator";
import { generateReviewKey } from "../validation/duplicate-checks/review.validator";

/**
 * Migration utility to populate normalized keys and duplicate keys
 * for existing records in the database. This ensures that duplicate
 * detection works for data created before the implementation of this system.
 */
export async function migrateValidationKeys() {
  console.warn("[Migration] Starting validation keys migration...");

  try {
    await typedDb.transaction(
      "rw",
      [
        "goals",
        "savingsGoals",
        "categories",
        "transactions",
        "healthEntries",
        "healthWorkouts",
        "reviews",
        "events",
        "notifications",
      ],
      async () => {
        // 1. Goals
        const goals = await typedDb.goals.toArray();
        for (const goal of goals) {
          if (!goal.normalizedTitle) {
            await typedDb.goals.update(goal.id, {
              normalizedTitle: normalizeText(goal.title),
            });
          }
        }

        // 2. Savings Goals
        const savingsGoals = await typedDb.savingsGoals.toArray();
        for (const sg of savingsGoals) {
          if (!sg.normalizedTitle) {
            await typedDb.savingsGoals.update(sg.id, {
              normalizedTitle: normalizeText(sg.title),
            });
          }
        }

        // 3. Categories
        const categories = await typedDb.categories.toArray();
        for (const cat of categories) {
          if (!cat.normalizedName) {
            await typedDb.categories.update(cat.id, {
              normalizedName: normalizeText(cat.name),
            });
          }
        }

        // 4. Transactions
        const transactions = await typedDb.transactions.toArray();
        for (const tx of transactions) {
          if (!tx.duplicateKey) {
            await typedDb.transactions.update(tx.id, {
              duplicateKey: generateTransactionDuplicateKey(
                tx.amount,
                tx.transactionDate,
                tx.counterParty || "unknown",
                tx.note || "",
              ),
            });
          }
        }

        // 5. Health Entries
        const healthEntries = await typedDb.healthEntries.toArray();
        for (const entry of healthEntries) {
          if (!entry.healthKey) {
            await typedDb.healthEntries.update(entry.id, {
              healthKey: generateHealthKey(
                entry.createdAt.split("T")[0],
                entry.type,
              ),
            });
          }
        }

        // 6. Health Workouts
        const workouts = await typedDb.healthWorkouts.toArray();
        for (const workout of workouts) {
          if (!workout.workoutKey) {
            await typedDb.healthWorkouts.update(workout.id, {
              workoutKey: generateWorkoutKey(
                workout.createdAt.split("T")[0],
                workout.type,
                workout.name,
              ),
            });
          }
        }

        // 7. Reviews
        const reviews = await typedDb.reviews.toArray();
        for (const review of reviews) {
          if (!review.reviewKey) {
            await typedDb.reviews.update(review.id, {
              reviewKey: generateReviewKey(
                review.period,
                review.createdAt.split("T")[0],
              ),
            });
          }
        }

        // 8. Events
        const events = await typedDb.events.toArray();
        for (const event of events) {
          if (!event.normalizedTitle) {
            await typedDb.events.update(event.id, {
              normalizedTitle: normalizeText(event.title),
            });
          }
        }

        // 9. Notifications
        const notifications = await typedDb.notifications.toArray();
        for (const note of notifications) {
          if (!note.normalizedTitle) {
            await typedDb.notifications.update(note.id, {
              normalizedTitle: normalizeText(note.title),
            });
          }
        }
      },
    );

    console.warn(
      "[Migration] Validation keys migration completed successfully.",
    );
  } catch (error) {
    console.error("[Migration] Error during validation keys migration:", error);
  }
}
