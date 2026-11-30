# Resend e-mail templates

Paste-ready HTML for the membership e-mails in the Bastlírna look (near-black `#05080C`, cyan `#2FD6FF`, amber `#F3B21B`, IBM Plex Mono, square corners, no gradients or shadows). All styles are inline and the layout is table-based, so the markup survives Gmail, Outlook and Apple Mail.

**Do not edit these files by hand.** The source is `src/lib/membership/email-templates.ts`. After a change run:

```bash
pnpm emails:export
```

A test (`email-templates.test.ts`) fails when the files and the source differ.

## Use in Resend

1. Resend → **Templates** → **Create template** → switch the editor to HTML.
2. Paste the whole file content.
3. Declare the variables from the table (Resend uses `{{{VARIABLE}}}`).
4. Fill in the subject from the table.
5. Publish the template and store its ID in the environment variable from the table (`.env.example` and the Vercel project).

The app escapes every value and sends `—` for empty ones (`templateVariables` in `email-templates.ts`), because Resend renders `{{{VARIABLE}}}` unescaped. It also sends the subject itself, which overrides the template subject. When a template ID is not set, the app sends the same template as inline HTML and text, so the e-mails work without this step.

| File | Environment variable | Subject | Variables |
|---|---|---|---|
| `membership-confirmation.html` | `RESEND_TEMPLATE_MEMBERSHIP_CONFIRMATION_ID` | `Registrace do Ostravské Bastlírny` | `NAME`, `MEMBERSHIP_ID`, `CONTACT_NOTE` |
| `membership-core-team.html` | `RESEND_TEMPLATE_MEMBERSHIP_CORE_TEAM_ID` | `Nová registrace aktivního člena` | `MEMBERSHIP_ID`, `NAME`, `DISCORD_USERNAME`, `AREAS`, `REGISTERED_AT`, `OUTLINE_URL` |

`membership-confirmation.html` goes to the person who registered, right after the registration is stored in Outline. `membership-core-team.html` goes to `MEMBERSHIP_NOTIFICATION_EMAIL`. Neither contains amounts, equipment or the member's e-mail address.
