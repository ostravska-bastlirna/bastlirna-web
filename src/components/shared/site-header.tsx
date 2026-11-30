import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LogoMark } from "@/components/shared/logo-mark";
import { MobileMenu } from "@/components/shared/mobile-menu";
import { SocialLinks } from "@/components/shared/social-links";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary";

export const SiteHeader = async () => {
  const t = await getTranslations("nav");
  const site = await getTranslations("site");
  const links = [
    { href: "/#o-bastlirne", label: t("about") },
    { href: "/hackerspace", label: t("hackerspace") },
    { href: "/membership", label: t("membership") },
    { href: "/qrcode", label: t("qr") },
  ];
  return (
    <header className="relative z-10 border-b border-primary/25 bg-background/85">
      <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-5 px-5 sm:px-8 lg:px-12">
        <Link href="/" className={`group inline-flex items-center gap-3 font-mono text-base tracking-[-.05em] text-white sm:text-lg ${focusRing}`} aria-label={t("homeLabel")}><LogoMark className="h-6 w-8 shrink-0 group-hover:[&_rect]:fill-amber" /><span>{site("nameFirst")}<span className="text-primary">_{site("nameSecond")}</span></span></Link>
        <nav className="hidden items-center gap-5 text-sm md:flex lg:gap-7" aria-label={t("label")}>
          {links.map(({ href, label }) => <Link key={href} className={`text-white/80 hover:text-primary ${focusRing}`} href={href}>{label}</Link>)}
          <SocialLinks />
        </nav>
        <MobileMenu openLabel={t("menuOpen")} closeLabel={t("menuClose")}>
          <nav aria-label={t("label")}>
            <ul className="grid">
              {links.map(({ href, label }) => <li key={href}><Link className={`flex min-h-12 items-center border-b border-primary/15 text-base text-white/80 hover:text-primary ${focusRing}`} href={href}>{label}</Link></li>)}
            </ul>
            <div className="mt-5"><SocialLinks /></div>
          </nav>
        </MobileMenu>
      </div>
    </header>
  );
};
