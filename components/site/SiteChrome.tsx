import type { ReactNode } from "react";
import Link from "next/link";
import { Header, Footer } from "@/components/Layout";
// With no sign-in key (publicSalesAllowed false) the header shows no account control:
// the component would paint a disabled "Sign-in coming soon" button.import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";

export type ChromeProps = { config: SiteConfig; route?: string; language?: string };

type LinkLike = { label?: string; text?: string; href: string };
type GroupLike = { title?: string; label?: string; links?: LinkLike[] };

const name = (item: LinkLike) => item.label ?? item.text ?? item.href;

function navLinks(config: SiteConfig, route?: string) {
  const items = (config.nav ?? []) as unknown as LinkLike[];
  return items.map((item) => {
    const active = route === item.href || (item.href !== "/" && route?.startsWith(item.href));
    return (
      <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}>
        {name(item)}
      </Link>
    );
  });
}

/** The brand mark and the site's name, as the home link. */
export function Brand({ config }: { config: SiteConfig }) {
  return (
    <Link href="/" className="ss-brand site-brand" aria-label={config.brandName ?? "Home"}>
      {config.brandLogo ? <img src={config.brandLogo} alt="" width="28" height="28" /> : null}
      <span>{config.brandName}</span>
    </Link>
  );
}

/** The shared header: the brand, the links close together, the account at the right. */
export function SiteHeader({ config, route, language }: ChromeProps) {
  const strings = uiStringsFor(language ?? "");
  return (
    <>
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Inter:wght@400;500;600&display=swap" />
      <Header
        brand={<Brand config={config} />}
        links={navLinks(config, route)}
        actions={undefined}
        menuLabel={strings.menuOpen}
        className="site-header"
      />
    </>
  );
}

/** The shared footer: a column per group of links, then the small print. */
export function SiteFooter({ config, language }: ChromeProps) {
  const strings = uiStringsFor(language ?? "");
  const groups = (config.footerGroups ?? []) as unknown as GroupLike[];
  const groupsToList = groups.length ? groups : [{ title: "Pages", links: (config.nav ?? []) as unknown as LinkLike[] }];
  return (
    <Footer
      smallprint={
        <>
          <span>
            © {new Date().getFullYear()} {config.brandName}. {strings.footerEstimate}
          </span>
          {config.footerNote ? <span>{config.footerNote}</span> : null}
        </>
      }
      className="site-footer"
    >
      {groupsToList.map((group, index) => (
        <div className="ss-footer-col" key={group.title ?? group.label ?? index}>
          <p className="ss-footer-head">{group.title ?? group.label}</p>
          <ul>
            {(group.links ?? []).map((item) => (
              <li key={item.href}>
                <Link href={item.href}>{name(item)}</Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Footer>
  );
}
