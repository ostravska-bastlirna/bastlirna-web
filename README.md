# Ostravská Bastlírna

Krátký web pro ostravskou komunitu lidí, kteří něco staví. Obsahuje úvodní stránku a stránku `/qrcode`.

## Spuštění

Vyžaduje Node.js 22+ a pnpm 11.6.0.

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Do `DISCORD_INVITE_URL` v `.env.local` vložte pozvánku ve tvaru `https://discord.gg/...` nebo `https://discord.com/invite/...`, případně vlastní přesměrování `https://discord.ostravska-bastlirna.cz` (Cloudflare redirect na aktuální pozvánku). Bez platného odkazu stránka zobrazí informaci, že pozvánka přibude. Nasazení musí mít stejnou proměnnou prostředí.

Do `LUMA_CALENDAR_URL` v `.env.local` vložte URL kalendáře organizace, např. `https://luma.com/ostravska-bastlirna` (podporuje i `https://lu.ma/...`). Tlačítko „Registrace na setkání“ v úvodu i „Kalendář všech akcí“ pod následujícími akcemi používají tuto stejnou proměnnou. Bez platné URL se obě tlačítka skryjí. Proměnnou nastavte také při nasazení.

Volitelně `GITHUB_URL` (odkaz ve tvaru `https://github.com/...`) a `LINKEDIN_URL` (`https://www.linkedin.com/...` nebo `https://linkedin.com/...`). Ikony GitHubu a LinkedInu se v navigaci i footeru zobrazí jen s platným odkazem; ikona Discordu používá `DISCORD_INVITE_URL`.

Volitelně `EVENT_URL` (https odkaz na detail nejbližší akce, např. událost na Discordu). Bez něj se tlačítko „Detail akce“ v úvodu nezobrazí.

## Akce

Akce se načítají živě z veřejného iCal feedu kalendáře na Lumě (`LUMA_ICS_URL` v `src/data/events.ts`), na webu se nic ručně nezapisuje. Sekce „následující akce“ ukazuje nejbližší tři akce, které ještě neskončily; zrušené akce vynechá. Název, čas (pražský), místo (první část adresy na Lumě) a odkaz na registraci se berou z Lumy. Feed se stahuje nejvýš jednou za 5 minut a stránka se obnovuje nejpozději minutu po konci akce. Když Luma neodpoví, sekce ukáže prázdný stav s odkazem na kalendář. Úvod a tlačítko pod seznamem vedou do kalendáře z `LUMA_CALENDAR_URL`.

## Hackerspace a členství

`/hackerspace`, `/membership` a `/membership/osobni-udaje` jsou veřejné a přístupné bez přihlášení. Registrace se zpřístupní po konfiguraci Outline a Turnstile; Discord webhook je volitelný. Konfigurace, registrační tok, Outline, Resend a informace o soukromí jsou popsané v [docs/membership.md](docs/membership.md).

## Ověření

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

