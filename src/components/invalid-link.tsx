import { Brand } from "./brand";

export function InvalidLink() {
  return (
    <main className="mx-auto max-w-lg px-4 py-20">
      <Brand />
      <h1 className="mt-8 font-serif text-4xl">This link does not match a launch</h1>
      <p className="mt-3 text-sm leading-6 text-muted">Ask your Interact AI contact for a new link. This page cannot open the dashboard or any other client.</p>
    </main>
  );
}
