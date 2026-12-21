import { Section, Closing, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { sectionParts, Updated } from "./copy";

import type { NativeRouteProps } from "@/components/native/registry";

/** About: a reading page in the pricing family. The title with its lead and links, then one band per section, then the tool. */
export default function AboutPage({ content, config }: NativeRouteProps) {
  const strings = uiStringsFor("");
  const sections = (content.sections ?? []) as unknown as Record<string, unknown>[];
  const ctas = (content.ctas ?? []) as { label?: string; href: string; primary?: boolean }[];
  const updated = typeof content.dateModified === "string" ? content.dateModified : (config.routes.find((route) => route.path === "/about/")?.lastModified ?? "");
  const updatedDate = updated ? new Date(`${updated}T00:00:00Z`) : null;
  const updatedLabel = updatedDate && !Number.isNaN(updatedDate.getTime())
    ? updatedDate.toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" }) : "";
  return (
    <>
      <SiteHeader config={config} route="/about/" />
      <main id="main" className="page about-page">
        <Section id="about" level={1} title={content.h1} lead={content.heroText || content.description}>
          <p className="about-ctas">
            {ctas.map((cta) => (
              <a key={cta.href} className={cta.primary ? "ss-primary" : "ss-secondary"} href={cta.href}>
                {cta.label}
              </a>
            ))}
          </p>
        </Section>
        {sections.map((section, index) => (
          <Section
            key={String(section.id ?? index)}
            id={section.id ? String(section.id) : undefined}
            title={section.title ? inline(String(section.title)) : undefined}
            band={index % 2 === 0}
            className="about-section"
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
        {updatedLabel ? <Updated date={updated} label={updatedLabel} /> : null}
      </main>
      <SiteFooter config={config} route="/about/" />
    </>
  );
}
