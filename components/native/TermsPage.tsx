import { Section, Closing, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { sectionParts } from "./copy";
import type { NativeRouteProps } from "@/components/native/registry";

/** Terms: clauses as numbered sections; the section on what the estimate is not carries an annotated score card, the page's one figure. */
function EstimateCard() {
  return (
    <figure className="redpen-figure">
      <svg viewBox="0 0 320 140" role="img" aria-labelledby="est-title">
        <title id="est-title">A result card: 62 percent estimate, marked as an estimate and not an official Turnitin score.</title>
        <rect x="8" y="8" width="304" height="124" rx="10" className="rp-box" />
        <text x="24" y="40" className="rp-t">62% reads as AI</text>
        <text x="24" y="64" className="rp-s">estimate, low confidence</text>
        <path d="M24 78h150" className="rp-red-line" />
        <text x="24" y="104" className="rp-s rp-red">not an official score</text>
      </svg>
      <figcaption>What every result card says about itself.</figcaption>
    </figure>
  );
}

export default function TermsPage({ content, config }: NativeRouteProps) {
  const strings = uiStringsFor("");
  const sections = (content.sections ?? []) as unknown as Record<string, unknown>[];
  const text = JSON.stringify(sections);
  const asideFor = (section: Record<string, unknown>) => (/estimate|score/i.test(String(section.id)) || /not an official|no guarantee/i.test(String(section.body)))
    ? <EstimateCard />
    : undefined;
  return (
    <>
      <SiteHeader config={config} route="/terms/" />
      <main id="main" className="page legal-page terms-page">
      <article>
        {sections.map((section, index) => (
          <Section
            key={String(section.id ?? index)}
            id={section.id ? String(section.id) : undefined}
            level={index === 0 ? 1 : 2}
            title={index === 0 ? content.h1 : section.title ? inline(String(section.title)) : undefined}
            lead={index === 0 ? content.heroText || content.description : undefined}
            aside={index > 0 && !text.includes("undefined") ? asideFor(section) : undefined}
            band={index % 2 === 1}
          >
            {sectionParts(section)}
          </Section>
        ))}
        <Closing
          id="check-again"
          title={strings.closingTitle}
          line={strings.closingLine}
          action={<a className="ss-primary" href="/#tool" data-shipsite-cta data-shipsite-moment="page">{strings.toolStart}</a>}
        />
      </article>
      </main>
      <SiteFooter config={config} route="/terms/" />
    </>
  );
}
