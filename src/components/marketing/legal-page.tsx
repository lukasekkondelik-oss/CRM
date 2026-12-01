import Link from "next/link";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-20">
      <Link href="/uvod" className="text-sm text-muted-foreground hover:text-foreground">← Zpět na úvod</Link>
      <h1 className="mt-6 text-4xl">{title}</h1>
      <div className="mt-8 space-y-4 text-[15px] text-muted-foreground [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:text-foreground [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-2">{children}</div>
    </div>
  );
}
