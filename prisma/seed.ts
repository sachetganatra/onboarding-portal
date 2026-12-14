import { prisma } from "../src/lib/db";
import { createSampleClient } from "../src/lib/sample";

async function main() {
  const id = await createSampleClient();
  console.log(`Sample client ready: ${id}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
