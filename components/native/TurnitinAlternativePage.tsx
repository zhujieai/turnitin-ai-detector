import { Section, Faq, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import ScoreTool from "./ScoreTool";
import { sectionParts, Updated } from "./copy";
import type { NativeRouteProps } from "@/components/native/registry";

/** The compare page: the free tool first, then the honest comparison against Turnitin's report. */
export default function TurnitinAlternativePage({ content, config }: NativeRouteProps) {
  const strings = uiStringsFor("");
  const sections = (content.sections ?? []) as unknown as Record<string, unknown>[];
  const faq = content.faq ?? [];
  const route = config.routes.find((r) => r.path === "/turnitin-ai-detector-alternative/");
  const updated = route?.lastModified ?? "";
  const updatedDate = updated ? new Date(`${updated}T00:00:00Z`) : null;
  const updatedLabel = updatedDate && !Number.isNaN(updatedDate.getTime())
    ? updatedDate.toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" })
    : "";
  return (
    <>
      <SiteHeader config={config} route="/turnitin-ai-detector-alternative/" />
      <main id="main" className="page guide-page">
        <Section id="free-turnitin-ai-detector-alternative" level={1} title={content.h1} lead={content.heroText || content.description}>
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
        {sections.map((section, index) => (
          <Section
            key={String(section.id ?? index)}
            id={section.id ? String(section.id) : undefined}
            title={section.title ? inline(String(section.title)) : undefined}
            band={index % 2 === 0}
            className="guide-section"
          >
            {sectionParts(section)}
          </Section>
        ))}
        {updatedLabel ? <Updated date={updated} label={updatedLabel} /> : null}
        {faq.length ? (
          <Section id="faq" title={((content as { faqTitle?: string }).faqTitle ?? strings.faqTitle)} className="guide-faq">
            <Faq items={faq as { question: string; answer: string }[]} />
          </Section>
        ) : null}
        <Section id="tool" title="Check a draft now" className="guide-section">
          <ScoreTool strings={strings} />
        </Section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
