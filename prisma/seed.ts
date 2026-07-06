/**
 * Seeds the database with a handful of demo tasks so the UI (list, filters,
 * edit, export) can be explored immediately without needing an Anthropic
 * API key first. Run with: npm run seed
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const count = await prisma.task.count();
  if (count > 0) {
    console.log(`Database already has ${count} task(s) — skipping seed.`);
    return;
  }

  const today = new Date();
  const inDays = (n: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + n);
    d.setUTCHours(0, 0, 0, 0);
    return d;
  };

  await prisma.task.createMany({
    data: [
      {
        description: "Integrate the payments API",
        owner: "Rahul",
        dueDate: inDays(3),
        dueDatePhrase: "by Friday",
        priority: "HIGH",
        status: "IN_PROGRESS",
        sourceBatchId: "seed",
        sourceHash: "seed-1",
      },
      {
        description: "Update the onboarding docs",
        owner: null,
        dueDate: inDays(0),
        dueDatePhrase: "today",
        priority: "HIGH",
        status: "TODO",
        sourceBatchId: "seed",
        sourceHash: "seed-2",
      },
      {
        description: "Design review for the new dashboard",
        owner: "Priya",
        dueDate: inDays(7),
        dueDatePhrase: "sometime next week",
        priority: "LOW",
        status: "TODO",
        sourceBatchId: "seed",
        sourceHash: "seed-3",
      },
      {
        description: "Fix the flaky checkout test",
        owner: null,
        dueDate: null,
        dueDatePhrase: null,
        priority: "HIGH",
        status: "DONE",
        sourceBatchId: "seed",
        sourceHash: "seed-4",
      },
    ],
  });

  console.log("Seeded 4 demo tasks.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
