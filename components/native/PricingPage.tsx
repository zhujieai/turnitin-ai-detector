import { Section, Faq, Closing, Plans, PlanCard, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { sectionParts } from "./copy";
import type { NativeRouteProps } from "@/components/native/registry";

type PlanItem = { id?: string; title?: string; body?: string; label?: string; text?: string };

/** Pricing: the four ways to pay side by side, then the comparison table and the questions a buyer asks. */
export default function PricingPage({ content, config }: NativeRouteProps) {
  const strings = uiStringsFor("");
  const sections = (content.sections ?? []) as unknown as Record<string, unknown>[];
  const plansSection = sections.find((section) => section.id === "plans");
  const planItems = (plansSection?.items ?? []) as PlanItem[];
  const rest = sections.filter((section) => section.id !== "plans");
  const faq = content.faq ?? [];
  const price = (text: string) => {
    const match = text.match(/\$[\d.]+/);
    return match ? match[0] : "";
  };
  const planPrice = ["$0", "$8", "$6.67", "$3.99"];
  const updated = typeof content.dateModified === "string" ? content.dateModified : "";
  const updatedDate = updated ? new Date(`${updated}T00:00:00Z`) : null;
  const updatedLabel = updatedDate && !Number.isNaN(updatedDate.getTime())
    ? updatedDate.toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" })
    : "";
  const featured = [false, true, false, false];
  const billing = [undefined, "month", "year", undefined] as ("month" | "year" | undefined)[];
  return (
    <>
      <SiteHeader config={config} route="/pricing/" />
      <main id="main" className="page pricing-page">
        <Section id="plans" level={1} title={content.h1} lead={content.description}>
          <Plans className="site-plans">
            {planItems.map((item, index) => (
              <PlanCard
                key={item.id ?? index}
                name={inline(item.title ?? "")}
                price={planPrice[index] ?? price(item.body ?? "")}
                period={<span> {index === 3 ? "once" : index === 2 ? "a month, billed yearly" : index === 1 ? "a month" : "forever"}</span>}
                terms={inline((item.body ?? "").replace(/^\$[\d.]+\s*(a month|once)?[.:]?\s*/i, ""))}
                features={[]}
                featured={featured[index]}
                billing={billing[index]}
                className="pricing-card"
              />
            ))}
          </Plans>
          <p className="pricing-note">{strings.pricingNote}</p>
        </Section>
        {rest.map((section, index) => (
          <Section
            key={String(section.id ?? index)}
            id={section.id ? String(section.id) : undefined}
            title={section.title ? inline(String(section.title)) : undefined}
            band={index % 2 === 0}
            className="pricing-section"
          >
            {sectionParts(section)}
          </Section>
        ))}
        {faq.length ? (
          <Section id="faq" title={strings.faqTitle} className="pricing-faq">
            <Faq items={faq.map((item: { question: string; answer: string }) => ({ question: item.question, answer: item.answer }))} />
          </Section>
        ) : null}
        <Closing
          id="check-again"
          title={strings.closingTitle}
          line={strings.closingLine}
          action={<a className="ss-primary" href="/#tool" data-shipsite-cta data-shipsite-moment="page">{strings.toolStart}</a>}
        />
        {updatedLabel ? (
          <div className="ss-container">
            <p className="legal-meta home-updated">
              Last updated <time dateTime={updated}>{updatedLabel}</time>.
            </p>
          </div>
        ) : null}
      </main>
      <SiteFooter config={config} route="/pricing/" />
    </>
  );
}
