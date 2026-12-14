import { Brand } from "@/components/brand";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-4 py-20">
      <Brand href="/" />
      <h1 className="mt-8 font-serif text-4xl">That page is not here</h1>
    </main>
  );
}
