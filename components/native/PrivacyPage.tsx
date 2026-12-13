import { Section, Closing, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { sectionParts } from "./copy";
import type { NativeRouteProps } from "@/components/native/registry";

/** Privacy: a reading page. Each clause its own section; "Your Files" carries the page's one figure, the two lanes a draft can take. */
function Lanes() {
  return (
    <figure className="redpen-figure">
      <svg viewBox="0 0 320 150" role="img" aria-labelledby="lanes-title">
        <title id="lanes-title">A draft checked on your device stays there; a cloud check sends its text to the operator's storage for 24 hours.</title>
        <rect x="8" y="10" width="130" height="56" rx="10" className="rp-box" />
        <text x="73" y="33" textAnchor="middle" className="rp-t">Free check</text>
        <text x="73" y="52" textAnchor="middle" className="rp-s">your device only</text>
        <rect x="182" y="10" width="130" height="56" rx="10" className="rp-box" />
        <text x="247" y="33" textAnchor="middle" className="rp-t">Cloud check</text>
        <text x="247" y="52" textAnchor="middle" className="rp-s">operator storage</text>
        <path d="M73 66v28" className="rp-line" />
        <text x="73" y="112" textAnchor="middle" className="rp-s">nothing uploaded</text>
        <path d="M247 66v28" className="rp-line rp-red" />
        <text x="247" y="112" textAnchor="middle" className="rp-s rp-red">deleted within 24 h</text>
      </svg>
      <figcaption>Where a checked draft goes, by lane.</figcaption>
    </figure>
  );
}

export default function PrivacyPage({ content, config }: NativeRouteProps) {
  const strings = uiStringsFor("");
  const sections = (content.sections ?? []) as unknown as Record<string, unknown>[];
  return (
    <>
      <SiteHeader config={config} route="/privacy/" />
      <main id="main" className="page legal-page privacy-page">
      <article>
        {sections.map((section, index) => (
          <Section
            key={String(section.id ?? index)}
            id={section.id ? String(section.id) : undefined}
            level={index === 0 ? 1 : 2}
            title={index === 0 ? content.h1 : section.title ? inline(String(section.title)) : undefined}
            lead={index === 0 ? content.heroText || content.description : undefined}
            aside={section.id === "your-files" ? <Lanes /> : undefined}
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
      <SiteFooter config={config} route="/privacy/" />
    </>
  );
}
