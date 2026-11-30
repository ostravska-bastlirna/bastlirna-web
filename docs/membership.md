# Hackerspace a členství

Stránky `/hackerspace`, `/membership` a `/membership/osobni-udaje` jsou veřejné, dostupné bez přihlášení a indexovatelné. Členství je v hlavním menu, na hackerspace a v patičce úvodní stránky. Veřejné adresy obsahuje `/sitemap.xml`. Registrační tok nepoužívá přihlašovací cookie.

## Architektura

Vše běží v existující Next.js aplikaci na Vercelu. Nepoužívá se databáze, cron, fronta, worker ani samostatný backend.

```
prohlížeč ── POST /api/membership ──► Route Handler (Node, maxDuration 60 s)
                                        1. Origin, Content-Type, limit těla 64 kB
                                        2. Zod validace (sdílené schéma)
                                        3. Cloudflare Turnstile
                                        4. Membership ID = MEM-<hash(submissionId)>
                                        5. Outline: privátní kolekce? existuje už dokument? stejný e-mail?
                                        6. Outline documents.create (id = submissionId)   ← jediný trvalý zápis
                                        7. Promise.allSettled: e-mail členovi, e-mail Core Teamu, Discord webhook
                                        8. 200 → success banner
```

| Soubor | Účel |
|---|---|
| `src/lib/membership/schema.ts` | Zod schéma pro formulář i API, limity |
| `src/lib/membership/register.ts` | Registrační tok |
| `src/lib/membership/outline.ts` | Outline REST klient |
| `src/lib/membership/document.ts`, `markdown.ts` | Obsah členského dokumentu, escapování |
| `src/lib/membership/notifications.ts` | Resend a Discord |
| `src/data/hackerspace.ts` | Výsledky ankety, zázemí, roadmapa (`CURRENT_PHASE`) |

## Dostupnost registrací

Registrace jsou dostupné automaticky, pokud jsou nakonfigurované Outline (`OUTLINE_*`) a `TURNSTILE_SECRET_KEY`. Pro widget ve formuláři nastavte také `NEXT_PUBLIC_TURNSTILE_SITE_KEY`. Bez konfigurace integrací API vrací `503 disabled`; samotné stránky zůstávají veřejné. Neexistuje přepínač zapnutí ani preview přihlášení.


## API `POST /api/membership`

Tělo: JSON podle `membershipSchema` (`src/lib/membership/schema.ts`), max. 64 kB, textová pole mají délkové limity. Odpověď:

| Status | `error.code` | Význam |
|---|---|---|
| 200 | – | `{ ok: true, membershipId }`, dokument je potvrzeně v Outline |
| 400 | `bad_request` | neplatný JSON, chybí submission ID, honeypot |
| 403 | `verification` / `bad_request` | Turnstile selhal / cizí Origin |
| 413 | `payload_too_large` | tělo nad 64 kB |
| 415 | `bad_request` | jiný Content-Type než JSON |
| 422 | `validation` | `error.fields` = { cesta pole: klíč chyby } |
| 429 | `rate_limited` | best-effort limit instance |
| 503 | `disabled` / `unavailable` | chybí konfigurace integrací / Outline nedostupný nebo výsledek nejistý |

Formulář při chybě ponechá vyplněné hodnoty i stejné submission ID (uložené v `sessionStorage`) a zobrazí srozumitelnou hlášku bez technických detailů.

## Outline integrace

Runtime volá přímo Outline REST API (`collections.info`, `documents.info`, `documents.list`, `documents.search`, `documents.create`). Na MCP nezávisí. Aplikace dokumenty jen vytváří, nikdy je neupravuje, nemaže ani nepřesouvá, takže nedochází k read-modify-write.

Před každým zápisem se ověřuje, že:

- kolekce `OUTLINE_MEMBERSHIP_COLLECTION_ID` je privátní (`permission === null`, tedy žádný výchozí přístup celého workspace), jinak se nic nezapíše,
- nadřazený dokument `OUTLINE_MEMBERSHIP_PARENT_DOCUMENT_ID` leží v této kolekci,
- vytvořený dokument skončil ve správné kolekci a pod správným rodičem.

ID kolekce a rodiče pochází jen z env, nikdy od klienta. Veřejné sdílené odkazy (`shares.create`) aplikace nevytváří.

### Struktura v Outline (založeno 29. 11. 2026)

```
Core Team – Operations      privátní kolekce (permission: null), id 95a4bf1e-d785-4f2e-ac75-d0381abcce22
├── Membership Registry     rodič registrací, id 40fa3c1b-ca2e-45a9-9193-18dcbb354349
├── Equipment Registry      ruční tabulka
├── Financial Commitments   ruční tabulka
└── Partnerships & Spaces   ruční evidence (podklady zatím v Bastlírna Ostrava › CORE › Prostory)
```

Tato ID patří do `OUTLINE_MEMBERSHIP_COLLECTION_ID` a `OUTLINE_MEMBERSHIP_PARENT_DOCUMENT_ID`. Kolekce má zatím zapnuté veřejné sdílení dokumentů (`sharing: true`). Přes API ho vypnout nešlo, vypni ho ručně v nastavení kolekce. Členy kolekce přidává admin ručně.

Šablony souhrnných registrů jsou v [docs/outline-registry-templates.md](outline-registry-templates.md).

### Členský dokument

Název `MEM-{10 hex} – {jméno}`. Membership ID je odvozené z hashe submission ID, takže není sekvenční a při opakování požadavku zůstává stejné. Sekce: Metadata registrace, Kontaktní informace, Oblasti zapojení, Finanční přísliby, Vybavení a materiální podpora (volný popis od člena; Core Team ho při zpracování rozepíše do Equipment Registry s ID `MEM-…-E01`), Časové možnosti a znalosti, Komunitní projekty, Partnerství a kontakty, Potvrzení registrace, Interní poznámky Core Teamu.

Uživatelské hodnoty jsou escapované (`src/lib/membership/markdown.ts`): každý markdownový znak dostane zpětné lomítko, řídicí a bidi znaky se odstraní, v tabulkách se odřádkování mění na mezeru a víceřádkové texty jdou do citace. Uživatel tak nemůže vložit nadpis, odkaz, HTML ani mention.

## Idempotence a duplicity

- Klient vygeneruje UUID (submission ID) a drží ho v `sessionStorage`, dokud registrace neprojde. Opakované odeslání po chybě sítě použije stejné ID.
- Submission ID se posílá jako `id` v `documents.create`. Pokud instance tento parametr podporuje, druhý create se stejným ID narazí na unikátní klíč.
- Před vytvořením se dokument hledá podle ID (`documents.info`) a podle Membership ID v názvu mezi potomky registru (`documents.list`, max. 1000 dokumentů).
- Pokud dokument už existuje, API vrátí úspěch a **znovu nenotifikuje** (Discord nemá idempotenci).
- Pokud `documents.create` skončí nejednoznačně (timeout, síť, 5xx), API se nejdřív podívá, jestli dokument vznikl. Když ano, vrátí úspěch. Když ne, vrátí `unavailable` a **nic dalšího nevytváří**. Uživatel může bezpečně odeslat znovu.
- Stejný e-mail v jiné registraci (`documents.search`, best effort) registraci neblokuje, jen ji v metadatech označí jako „Možný duplikát“. Neblokuje se proto, aby formulář neprozrazoval, kdo je registrovaný.

**Omezení:** bez vlastní databáze nelze zaručit atomickou deduplikaci ani exactly-once zpracování. Dva souběžné požadavky se stejným submission ID mohou oba projít kontrolou. Duplicitu pak zastaví jen unikátní `id` v Outline, pokud ho instance respektuje. Ověřte to na testovací instanci (viz otevřené otázky).

## Notifikace

Běží paralelně (`Promise.allSettled`) až po potvrzeném dokumentu. Každá má vlastní timeout (Resend 8 s, Discord 5 s) a selhání žádné z nich nezmění úspěšnou odpověď. Výsledek se zaloguje jen jako název kanálu a HTTP status.

- **Potvrzení členovi** (Resend, šablona `emails/resend/membership-confirmation.html`, předmět „Registrace do Ostravské Bastlírny“): poděkování, Membership ID, další kroky, kontakt přes Discord a `MEMBERSHIP_CONTACT_EMAIL`. Bez částek a vybavení. Idempotency key `membership-confirmation/{MEM-ID}`.
- **Core Team** (Resend na `MEMBERSHIP_NOTIFICATION_EMAIL`, šablona `emails/resend/membership-core-team.html`, předmět „Nová registrace aktivního člena“): Membership ID, jméno, Discord username, oblasti, datum a odkaz do Outline. Idempotency key `membership-core-team/{MEM-ID}`.
- **Discord webhook** (`DISCORD_MEMBERSHIP_WEBHOOK_URL`, volitelný): Membership ID, Discord username, oblasti, stav „Čeká na kontaktování“ a odkaz. `allowed_mentions: { parse: [] }` a escapování markdownu brání pingům. Bez e-mailu, částek a vybavení.

Neexistuje persistentní retry. Pokud funkce skončí po uložení dokumentu, ale před odesláním notifikací, notifikace se neodešlou. Core Team proto má jako zdroj pravdy kontrolovat přímo Membership Registry.

## Logy

Logují se jen JSON události se `submissionId`, `membershipId`, kódy a HTTP statusy (`scope: "membership"`). Žádný obsah formuláře, e-mail, jméno ani secrets. Web nepoužívá analytiku ani session recording (Clarity apod.). Kdyby se v budoucnu přidaly, musí se stránky `/membership*` vyřadit.

## Manuální správa členství

Stav eviduje Core Team přímo v dokumentu (pole „Stav registrace“, „Datum poslední změny stavu“, „Odpovědný organizátor“ a sekce Interní poznámky). Povolené stavy: `REGISTERED` (výchozí) → `CONTACTED` → `COMMITMENTS_CONFIRMED` → `ACTIVE_MEMBER`, dále `WITHDRAWN` a `ARCHIVED`. `ACTIVE_MEMBER` až po kontaktu a potvrzení možností. Role na Discordu se přidělují ručně. U peněz rozlišujte nabídnuto / potvrzeno / skutečně přijato, u vybavení nabídnuto / potvrzeno / převzato. Souhrnné registry se aktualizují ručně a zdrojem pravdy zůstávají členské dokumenty.

## Oprava a odstranění údajů

1. Oprava: Core Team upraví členský dokument v Outline a do Interních poznámek zapíše datum a důvod.
2. Smazání: smažte členský dokument v Outline a vysypte ho i z koše Outline, pak odstraňte řádky s jeho Membership ID ze souhrnných registrů (Equipment, Financial, Partnerships).
3. Notifikace: smažte zprávu webhooku v Core Team kanálu na Discordu a e-mail z `MEMBERSHIP_NOTIFICATION_EMAIL`. Potvrzovací e-mail ve schránce člena smazat nejde. V Resendu zůstávají logy odeslání podle jeho retence.
4. Revize v historii dokumentu Outline a zálohy: data v zálohách zůstávají, dokud se záloha nepřepíše.

## Zálohování

Outline je self-hosted, takže registrace jsou tak bezpečné, jak bezpečné jsou zálohy jeho databáze a úložiště příloh. Před spuštěním ověřte pravidelnou zálohu PostgreSQL instance Outline, kdo k zálohám má přístup a jestli jsou šifrované, a vyzkoušejte obnovu. Případně doplňte i export kolekce Core Team – Operations (Markdown/JSON) s omezeným přístupem.

## GDPR a bezpečnost

- Data vidí jen pověření organizátoři: privátní kolekce bez přístupu běžných členů. Komunitní AI asistent nesmí mít token ani členství v této kolekci. API klíč pro web zakládejte pod účtem, který vidí jen tuto kolekci, a pokud to verze instance umí, s omezenými scopes (`collections.info`, `documents.info`, `documents.list`, `documents.search`, `documents.create`).
- Minimalizace: žádná sériová čísla, adresy, telefon ani Discord User ID. Vybavení se popisuje volným textem.
- Externí zpracovatelé: Vercel (hosting), Cloudflare (Turnstile, případně Access), Oracle Cloud (VPS s Outline, region Frankfurt), Resend (e-maily), Discord (interní notifikace).
- E-maily jsou čistě transakční, žádný marketing.
- Informace o zpracování: `/membership/osobni-udaje` (verze `PRIVACY_NOTICE_VERSION` v `schema.ts`, ukládá se ke každé registraci). Správce: Jakub Vantuch (jakub.vantuch@ostravska-bastlirna.cz), po založení spolku se správcem stane spolek a vydá se nová verze. Právní základ: oprávněný zájem (čl. 6 odst. 1 písm. f). Retence: registrace bez vzniku členství 12 měsíců od posledního kontaktu, aktivní členové po dobu členství a 12 měsíců po jeho skončení, zálohy do přepsání. Potvrzující checkbox aktivního zapojení není souhlas se zpracováním.
- Veřejné statistiky v budoucnu jen agregované (stejně jako anketa na `/hackerspace`).

## Deployment na Vercelu

- Kompatibilní se současným nasazením: Next.js Route Handlers (Node runtime), žádná nová infrastruktura. `maxDuration = 60` s je pod výchozím limitem funkcí (300 s), nejhorší případ toku je kolem 40 s.
- Env proměnné nastavte přes `vercel env` nebo v dashboardu. Secrets nikdy s prefixem `NEXT_PUBLIC_`. Jediná veřejná je site key Turnstile.
- Doporučené pravidlo Vercel WAF (rate limit): `POST /api/membership`, například 10 požadavků za 10 minut na IP. In-memory limity v kódu jsou jen pojistka v rámci jedné instance.
- Ověřte dostupnost Outline API z Vercelu: po nastavení env zavolejte z Preview deploymentu registraci proti **testovací** kolekci a sledujte logy `outline_*`.

## Manuální konfigurace

**Outline** (kolekce a dokumenty už existují, viz výše):
1. V nastavení kolekce „Core Team – Operations“ vypnout veřejné sdílení a přidat jen pověřené organizátory.
2. Ověřit, že komunitní AI asistent ke kolekci nemá přístup.
3. Vytvořit API klíč s minimálními oprávněními a nastavit `OUTLINE_URL`, `OUTLINE_API_KEY`, `OUTLINE_MEMBERSHIP_COLLECTION_ID`, `OUTLINE_MEMBERSHIP_PARENT_DOCUMENT_ID`.
4. Pokud je Outline za Cloudflare Access: vytvořit Service Token, přidat Access policy „Service Auth“ pro `/api/*` a nastavit `OUTLINE_CF_ACCESS_CLIENT_ID` a `OUTLINE_CF_ACCESS_CLIENT_SECRET`. Access nevypínat.

**Resend:** ověřit odesílací doménu (SPF, DKIM, případně DMARC), vytvořit API klíč s oprávněním jen „sending access“ pro tuto doménu a nastavit `RESEND_API_KEY`, `MEMBERSHIP_FROM_EMAIL` a `MEMBERSHIP_NOTIFICATION_EMAIL`. Volitelně vložit šablony z `emails/resend/` do Resend Templates a jejich ID nastavit do `RESEND_TEMPLATE_MEMBERSHIP_CONFIRMATION_ID` a `RESEND_TEMPLATE_MEMBERSHIP_CORE_TEAM_ID` (postup v [emails/resend/README.md](../emails/resend/README.md)). Bez nich se odešlou stejné e-maily jako inline HTML.

**Turnstile:** v Cloudflare vytvořit widget (režim Managed) pro produkční doménu (a localhost jen pro testovací widget) a nastavit `NEXT_PUBLIC_TURNSTILE_SITE_KEY` a `TURNSTILE_SECRET_KEY`. Pro testy jsou k dispozici oficiální testovací klíče Cloudflare.

**Discord (volitelný):** pro provoz pouze s Outline a e-mailem nechte `DISCORD_MEMBERSHIP_WEBHOOK_URL` prázdné nebo proměnnou vůbec nenastavujte. Registrace se uloží do Outline, potvrzení přijde členovi a upozornění na `MEMBERSHIP_NOTIFICATION_EMAIL`, pokud je Resend nakonfigurovaný. Discord notifikace se přeskočí a neblokuje registraci.

Pokud budete chtít Discord zapojit později: v privátním Core Team kanálu Nastavení kanálu → Integrace → Webhooky → Nový webhook, a URL vložit do `DISCORD_MEMBERSHIP_WEBHOOK_URL`. Pro testy použijte samostatný testovací kanál.

## Deployment checklist

- [ ] Outline: privátní kolekce, existující rodičovský dokument, správná ID a API klíč s potřebnými oprávněními
- [ ] Turnstile: hostname produkčního webu, odpovídající site key a secret; pro režim bez pre-clearance cookie nechat pre-clearance vypnutý
- [ ] Resend: ověřená doména, API klíč, odesílatel a příjemce upozornění; šablony publikované, pokud používáte jejich ID
- [ ] Pravidlo Vercel WAF pro `POST /api/membership`
- [x] Informace o zpracování osobních údajů doplněné (správce, právní základ, retence); `PRIVACY_NOTICE_VERSION` = `2026-11-30`
- [ ] `MEMBERSHIP_CONTACT_EMAIL` nastavený na kontaktní e-mail správce
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm build`
- [ ] Nový deployment s aktuálním kódem a env proměnnými
- [ ] Ověřit veřejný přístup bez cookie a jednu interní registraci: dokument v Outline, e-mail členovi i Core Teamu. Pak testovací registraci smazat podle postupu výše.

Discord webhook je volitelný. Stránky ani API nevyžadují žádné enable proměnné nebo preview heslo.

## Otevřené otázky před spuštěním registrací

- Verze provozované instance Outline: podporuje `id` v `documents.create`, API scopes a privátní kolekce s `permission: null`?
- Je Outline za Cloudflare Access a je z Vercelu dostupný?
- Kdo z Core Teamu má přístup ke kolekci a kdo spravuje stav registrací
- Zálohování instance Outline: zatím neexistuje (frekvence, šifrování, test obnovy)
- Po založení spolku: změnit správce a vydat novou verzi informací o zpracování
- Vercel plán a možnost nastavit WAF rate limit
