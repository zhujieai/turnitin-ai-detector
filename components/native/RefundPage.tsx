import { Section, Closing, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { sectionParts } from "./copy";
import type { NativeRouteProps } from "@/components/native/registry";

/** Refunds: the window drawn as one figure (the 14 days from purchase), then how to cancel and the credit pack's rule. */
function Window({ days }: { days: string }) {
  return (
    <figure className="redpen-figure">
      <svg viewBox="0 0 320 120" role="img" aria-labelledby="window-title">
        <title id="window-title">Full refund within 14 days of a Pro payment; after that the plan runs to the end of its period.</title>
        <rect x="8" y="40" width="304" height="24" rx="6" className="rp-track" />
        <rect x="8" y="40" width="152" height="24" rx="6" className="rp-red-fill" />
        <path d="M160 30v44" className="rp-line" />
        <text x="84" y="27" textAnchor="middle" className="rp-t rp-red">{days} days, full refund</text>
        <text x="238" y="27" textAnchor="middle" className="rp-t">runs to period end</text>
        <text x="12" y="92" className="rp-s">payment</text>
        <text x="308" y="92" textAnchor="end" className="rp-s">renewal or expiry</text>
      </svg>
      <figcaption>The refund window, counted from the payment.</figcaption>
    </figure>
  );
}

export default function RefundPage({ content, config }: NativeRouteProps) {
  const strings = uiStringsFor("");
  const sections = (content.sections ?? []) as unknown as Record<string, unknown>[];
  const body = JSON.stringify(sections);
  const days = (body.match(/(\d+)\s+days?[^"]*refund/i) ?? [])[1] ?? "14";
  return (
    <>
      <SiteHeader config={config} route="/refund/" />
      <main id="main" className="page legal-page refund-page">
      <article>
        {sections.map((section, index) => (
          <Section
            key={String(section.id ?? index)}
            id={section.id ? String(section.id) : undefined}
            level={index === 0 ? 1 : 2}
            title={index === 0 ? content.h1 : section.title ? inline(String(section.title)) : undefined}
            lead={index === 0 ? content.heroText || content.description : undefined}
            aside={index === 0 ? <Window days={days} /> : undefined}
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
      <SiteFooter config={config} route="/refund/" />
    </>
  );
}
