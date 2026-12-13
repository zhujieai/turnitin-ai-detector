"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Header, Footer } from "@/components/Layout";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";

/** `route`/`currentPath` are accepted for callers; the header reads the live path itself. */
export type ChromeProps = { config: SiteConfig; route?: string; currentPath?: string; language?: string };

type LinkLike = { label?: string; text?: string; href: string };
type GroupLike = { title?: string; label?: string; links?: LinkLike[] };

const name = (item: LinkLike) => item.label ?? item.text ?? item.href;

function navLinks(config: SiteConfig, route?: string) {
  const items = (config.nav ?? []) as unknown as LinkLike[];
  return items.map((item) => {
    // A page may pass its route with or without the trailing slash the static export serves.
    const current = route?.replace(/\/+$/, "") ?? "";
    const active = current === item.href || (item.href !== "/" && current.startsWith(`${item.href}/`));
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

/**
 * The shared header: the brand and the links close together. With no sign-in key (publicSalesAllowed
 * false) it shows no account or checkout control: the site launches free first, and this component
 * mounts AccountArea only when the config turns accounts on.
 */
export function SiteHeader({ config, route, currentPath, language }: ChromeProps) {
  const strings = uiStringsFor(language ?? "");
  const pathname = usePathname();
  const path = currentPath ?? route ?? pathname;
  return (
    <>
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Inter:wght@400;500;600&display=swap" />
      <Header
        brand={<Brand config={config} />}
        links={navLinks(config, path)}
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
