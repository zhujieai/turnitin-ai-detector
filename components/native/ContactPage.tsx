"use client";

import { useState, type FormEvent } from "react";
import { Section, Closing, inline } from "@/components/Layout";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { sectionParts, Updated } from "./copy";
import type { NativeRouteProps } from "@/components/native/registry";

/** Contact: the form is the page's object, first and large; what to write and what cannot be helped sit beside and below it. */
export default function ContactPage({ content, config }: NativeRouteProps) {
  const strings = uiStringsFor("");
  const sections = (content.sections ?? []) as unknown as Record<string, unknown>[];
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");
  const updated = typeof content.dateModified === "string" ? content.dateModified : "";
  const updatedDate = updated ? new Date(`${updated}T00:00:00Z`) : null;
  const updatedLabel = updatedDate && !Number.isNaN(updatedDate.getTime())
    ? updatedDate.toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" })
    : "";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (status === "sending") return;
    if (!String(data.get("message") ?? "").trim() || !/.+@.+\..+/.test(String(data.get("email") ?? ""))) {
      setStatus("error");
      return;
    }
    setStatus("sending");
    try {
      const response = await fetch("/api/_site/contact", { method: "POST", body: data, headers: { accept: "application/json" } });
      if (!response.ok) throw new Error(String(response.status));
      setStatus("sent");
      form.reset();
      setMessage("");
    } catch {
      setStatus("error");
    }
  }

  return (
    <>
      <SiteHeader config={config} route="/contact/" />
      <main id="main" className="page contact-page">
      <article>
        <Section id="write" level={1} title={content.h1} lead={content.description} className="contact-form-section">
          <form className="contact-form" data-shipsite-contact onSubmit={submit} aria-busy={status === "sending"}>
            <div className="contact-fields">
              <label className="contact-label" htmlFor="contact-name">{strings.contactNameLabel}</label>
              <input id="contact-name" name="name" type="text" autoComplete="name" />
              <label className="contact-label" htmlFor="contact-email">{strings.contactEmailLabel}</label>
              <input id="contact-email" name="email" type="email" autoComplete="email" required />
              <label className="contact-label" htmlFor="contact-message">{strings.contactMessageLabel}</label>
              <textarea id="contact-message" name="message" rows={7} required value={message} onChange={(e) => setMessage(e.target.value)} />
            </div>
            <button className="ss-primary contact-send" type="submit" aria-disabled={status === "sending"}>
              {status === "sending" ? strings.contactSending : strings.contactSend}
            </button>
            <p className="contact-status" data-shipsite-status role="status" aria-live="polite">
              {status === "sent" ? strings.contactSent : status === "error" ? (message.trim() ? strings.contactError : strings.contactInvalid) : ""}
            </p>
          </form>
        </Section>
        {sections.map((section, index) => (
          <Section
            key={String(section.id ?? index)}
            id={section.id ? String(section.id) : undefined}
            title={section.title ? inline(String(section.title)) : undefined}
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
        {updatedLabel ? <Updated date={updated} label={updatedLabel} /> : null}
      </article>
      </main>
      <SiteFooter config={config} route="/contact/" />
    </>
  );
}
