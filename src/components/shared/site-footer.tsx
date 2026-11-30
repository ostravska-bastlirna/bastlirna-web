import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { DiscordAction } from "@/components/shared/discord-action";
import { LogoMark } from "@/components/shared/logo-mark";
import { SocialLinks } from "@/components/shared/social-links";
import { getDiscordInviteUrl } from "@/lib/links";
import styles from "./site-footer.module.css";

const linkClass = "inline-flex min-h-12 items-center text-sm text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary";

export const SiteFooter = async () => {
  const t = await getTranslations("home");
  const nav = await getTranslations("nav");
  return (
    <footer className="border-t border-primary/40 bg-surface px-5 py-16 sm:px-8 lg:px-12">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-9 lg:flex-row lg:items-end">
        <div>
          <LogoMark className="mb-8 h-12 w-16" />
          <p className="text-xs text-primary sm:text-sm" aria-hidden="true">$ {t("footerPrompt")}<span className={styles.cursor} /></p>
          <h2 className="mt-6 max-w-[25ch] text-2xl leading-tight sm:text-3xl">{t("footerTitle")}</h2>
          <p className="mt-4 max-w-[55ch] text-sm leading-7 text-muted">{t("footerText")}</p>
          <a href="mailto:hello@ostravska-bastlirna.cz" className={`${linkClass} mt-4 max-w-full break-all hover:text-foreground`}>hello@ostravska-bastlirna.cz</a>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <Link href="/membership" className={linkClass}>{nav("membership")}</Link>
          <Link href="/membership/osobni-udaje" className={linkClass}>{nav("privacy")}</Link>
          <SocialLinks variant="footer" />
          <DiscordAction inviteUrl={getDiscordInviteUrl()} variant="outline" />
        </div>
      </div>
    </footer>
  );
};
