import { Section, Faq, Closing, Cards, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { sectionParts, Updated } from "./copy";
import type { NativeRouteProps } from "@/components/native/registry";

type Item = { id?: string; title?: string; text?: string; body?: string };

/** The AI score guide: a reading page in the pricing family. The score bands as equal cards, then one band per section, then the tool. */
export default function AiScoreExplainedPage({ content, config }: NativeRouteProps) {
  const strings = uiStringsFor("");
  const sections = (content.sections ?? []) as unknown as Record<string, unknown>[];
  const bandsSection = sections.find((section) => section.id === "turnitin-score-meaning");
  const bandItems = (bandsSection?.items ?? []) as Item[];
  const rest = sections.filter((section) => section.id !== "turnitin-score-meaning");
  const faq = content.faq ?? [];
  const updated = typeof content.dateModified === "string" ? content.dateModified : (config.routes.find((route) => route.path === "/turnitin-ai-score-explained/")?.lastModified ?? "");
  const updatedDate = updated ? new Date(`${updated}T00:00:00Z`) : null;
  const updatedLabel = updatedDate && !Number.isNaN(updatedDate.getTime())
    ? updatedDate.toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" })
    : "";
  return (
    <>
      <SiteHeader config={config} route="/turnitin-ai-score-explained/" />
      <main id="main" className="page guide-page">
        <Section id="score-meaning" level={1} title={content.h1} lead={content.heroText || content.description}>
          {content.ctas?.length ? (
            <p className="about-ctas">
              {(content.ctas as { label?: string; href: string; primary?: boolean }[]).map((cta) => (
                <a key={cta.href} className={cta.primary ? "ss-primary" : "ss-secondary"} href={cta.href}>
                  {cta.label}
                </a>
              ))}
            </p>
          ) : null}
        </Section>
        {rest.map((section, index) => (
          <Section
            key={String(section.id ?? index)}
            id={section.id ? String(section.id) : undefined}
            title={section.title ? inline(String(section.title)) : undefined}
            band={index % 2 === 0}
            className="guide-section"
          >
            {sectionParts(section)}
            {String(section.id) === "turnitin-score-meaning" && bandItems.length ? (
              <Cards className="score-band-cards">
                {bandItems.map((item, i) => (
                  <article key={item.id ?? i}>
                    <h3>{inline(item.title ?? "")}</h3>
                    <p>{inline(item.text ?? item.body ?? "")}</p>
                  </article>
                ))}
              </Cards>
            ) : null}
          </Section>
        ))}
        {faq.length ? (
          <Section id="faq" title={strings.faqTitle} className="guide-faq">
            <Faq items={faq.map((item: { question: string; answer: string }) => ({ question: item.question, answer: item.answer }))} />
          </Section>
        ) : null}
        <Closing
          id="check-again"
          title={strings.closingTitle}
          line={strings.closingLine}
          action={<a className="ss-primary" href="/#tool" data-shipsite-cta data-shipsite-moment="page">{strings.toolStart}</a>}
        />
        {updatedLabel ? <Updated date={updated} label={updatedLabel} /> : null}
      </main>
      <SiteFooter config={config} route="/turnitin-ai-score-explained/" />
    </>
  );
}
