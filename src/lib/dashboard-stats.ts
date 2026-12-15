import { listClients, toDraft } from "./client-service";
import { deriveStage, matchesFilter } from "./stage";

export type LaunchOverviewStats = {
  live: number;
  pendingOnClient: number;
  pendingOnInteract: number;
  total: number;
};

export async function launchOverviewStats(): Promise<LaunchOverviewStats> {
  const clients = await listClients();
  const rows = clients.map((client) => {
    const tasks = client.tasks.map(toDraft);
    const stage = deriveStage(client);
    return { stageId: stage.id, tasks };
  });
  return {
    total: rows.length,
    live: rows.filter((row) => row.stageId === "live").length,
    pendingOnClient: rows.filter((row) => matchesFilter("waiting_on_client", row)).length,
    pendingOnInteract: rows.filter((row) => matchesFilter("waiting_on_interact", row)).length,
  };
}
