import { spawnSync } from "node:child_process";

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit", env: process.env });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run("npx", ["prisma", "generate"]);

if (process.env.DATABASE_URL?.trim()) {
  run("npx", ["prisma", "migrate", "deploy"]);
} else {
  console.warn("DATABASE_URL is unset; skipping prisma migrate deploy for this build.");
}

run("npx", ["next", "build"]);
