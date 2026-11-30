import { getTranslations } from "next-intl/server";

// Visible reminder that the page is an unpublished preview. Remove when the pages go public.
export const PreviewBar = async () => {
  const t = await getTranslations("preview");
  return (
    <div className="border-b border-amber/40 bg-surface">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-2 text-xs sm:px-8 lg:px-12">
        <p className="text-amber"><span aria-hidden="true">[!] </span>{t("badge")}</p>
        <form method="post" action="/api/preview/logout">
          <button type="submit" className="border-b border-primary/60 text-primary hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">{t("logout")}</button>
        </form>
      </div>
    </div>
  );
};
