import { useTranslation } from 'react-i18next';
import type { Section } from './content';

export function TextPage({ title, sections }: { title: string; sections: Record<'bg' | 'en', Section[]> }) {
  const { i18n } = useTranslation();
  const list = sections[i18n.language === 'en' ? 'en' : 'bg'];
  return (
    <article className="mx-auto max-w-3xl space-y-8 px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      {list.map((s) => (
        <section key={s.h} className="space-y-2">
          <h2 className="text-xl font-semibold">{s.h}</h2>
          {s.p.map((x) => <p key={x} className="leading-relaxed text-muted-foreground">{x}</p>)}
        </section>
      ))}
    </article>
  );
}
