import { Section, Closing, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { sectionParts } from "./copy";
import type { NativeRouteProps } from "@/components/native/registry";

/** Cookie policy: a short page with one table, the cookies by name. */
export default function CookiesPage({ content, config }: NativeRouteProps) {
  const strings = uiStringsFor("");
  const sections = (content.sections ?? []) as unknown as Record<string, unknown>[];
  return (
    <>
      <SiteHeader config={config} route="/cookies/" />
      <main id="main" className="page legal-page cookies-page">
      <article>
        {sections.map((section, index) => (
          <Section
            key={String(section.id ?? index)}
            id={section.id ? String(section.id) : undefined}
            level={index === 0 ? 1 : 2}
            title={index === 0 ? content.h1 : section.title ? inline(String(section.title)) : undefined}
            lead={index === 0 ? content.heroText : undefined}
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
      <SiteFooter config={config} route="/cookies/" />
    </>
  );
}
