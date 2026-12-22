import { Section, Faq, Closing, Plans, PlanCard, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { sectionParts, Updated } from "./copy";
import type { NativeRouteProps } from "@/components/native/registry";

type PlanItem = { id?: string; title?: string; body?: string; label?: string; text?: string };

/** Pricing: the four ways to pay side by side, then the comparison table and the questions a buyer asks. */
export default function PricingPage({ content, config }: NativeRouteProps) {
  const strings = uiStringsFor("");
  const sections = (content.sections ?? []) as unknown as Record<string, unknown>[];
  const plansSection = sections.find((section) => section.id === "plans");
  const planItems = (plansSection?.items ?? []) as PlanItem[];
  const billingNote = sections.find((section) => section.id === "faq");
  const rest = sections.filter((section) => section.id !== "plans" && section.id !== "faq");
  const faqTitle = (billingNote?.title as string | undefined) ?? strings.faqTitle;
  const faq = content.faq ?? [];
  const firstPrice = (text: string) => {
    const match = text.match(/\$[\d.]+/);
    return match ? match[0] : "";
  };
  const regularPrice = (text: string) => {
    const match = text.match(/pay (\$[\d.]+) for the first month/) ?? text.match(/\$[\d.]+ a month/) ?? text.match(/\$[\d.]+/);
    return match ? (match[1] ?? match[0]).replace(" a month", "") : "";
  };
  const periodOf = (title: string, body: string) =>
    /yearly/i.test(title) ? "a month, billed yearly" : /a month/.test(body) ? (/\"?first month|first-month/i.test(body) ? "first month" : "a month") : /\$0/.test(body) ? "forever" : "once";
  const termsOf = (body: string) => {
    const intro = /for the first month/.test(body);
    const rest = body
      .replace(/^[^.]*\.\s*/, "")
      .replace(/New customers pay \$[\d.]+ for the first month\.\s*/, "")
      .replace(/\$[\d.]+ a month, /, "")
      .replace(/\$[\d.]+\.?\s*/, "")
      .replace(/^save/, "Save");
    return intro ? `Then ${rest}` : rest;
  };
  const updated = typeof content.dateModified === "string" ? content.dateModified : "";
  const updatedDate = updated ? new Date(`${updated}T00:00:00Z`) : null;
  const updatedLabel = updatedDate && !Number.isNaN(updatedDate.getTime())
    ? updatedDate.toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" })
    : "";
  const featured = [false, true, false, false, false];
  const billing = [undefined, "month", "year", "month", "year"] as ("month" | "year" | undefined)[];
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
                price={firstPrice(item.body ?? "")}
                period={<span> {periodOf(item.title ?? "", item.body ?? "")}</span>}
                terms={inline(termsOf(item.body ?? ""))}
                features={[]}
                featured={featured[index] ?? false}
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
          <Section id="faq" title={faqTitle} lead={billingNote?.body as string | undefined} className="pricing-faq" band={rest.length % 2 === 0}>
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
          <Updated date={updated} label={updatedLabel} />
        ) : null}
      </main>
      <SiteFooter config={config} route="/pricing/" />
    </>
  );
}
