# Newsletter

People can sign up below the first words of the Journal. A small Worker takes the address and passes it to
[beehiiv](https://www.beehiiv.com/), which keeps the list and sends the emails. The site keeps no address, and neither
does the Worker. Why it is built this way is in [decision 0001](decisions/0001-public-and-private-apart.md) and
[decision 0003](decisions/0003-newsletter-behind-an-interface.md).

**State on 25 December 2026:** collects addresses and sends no email. The two
Turnstile widgets exist, and the page knows their public keys. What has to happen before an email goes out is in [Before the first newsletter](#before-the-first-newsletter).

```mermaid
flowchart LR
  page[Journal page] -- "1. loads when the form is used" --> turnstile[Cloudflare Turnstile]
  turnstile -- "2. token" --> page
  page -- "3. POST address, source, token" --> worker[Newsletter Worker]
  worker -- "4. is the token real?" --> turnstile
  worker -- "5. subscribe, no email" --> beehiiv[beehiiv]
```

## Files

| File | Job |
|---|---|
| `src/components/Signup.astro`, `src/scripts/signup.ts` | The form and what it does |
| `src/pages/privacy.astro` | The privacy notice, at `/privacy` |
| `workers/newsletter/src/handler.ts` | Every check, and every answer |
| `.../turnstile.ts` | Whether a token is real |
| `.../newsletter.ts`, `beehiiv.ts` | What the site needs from a service, and the one that does it |
| `.../shared.ts` | What page and Worker both know: address, sources, and the site key for each host |
| `.../index.ts` | The Worker for staging and production |
| `.../local.ts`, `pretend.ts` | The Worker on a computer, with nothing behind it |
| `workers/newsletter/wrangler.jsonc` | The three environments |
| `tests/unit/newsletter/`, `tests/newsletter.spec.ts` | Tests. None uses the internet |

## On a computer

```
npm run build
npx wrangler dev --config workers/newsletter/wrangler.jsonc --env local --assets dist
```

The whole site and the Worker are then at `http://localhost:8787`, on one host as they will be later, and in Cloudflare's
own runtime. No account or secret is needed. Nobody is written to: any address is taken, and one that begins with `down@`
shows what happens when the service is down. The browser does load Turnstile from Cloudflare, with a
[test key](https://developers.cloudflare.com/turnstile/troubleshooting/testing/) that always passes.

`npm run dev` shows the form, but has no Worker behind it: signing up says that it did not work.

`npm run test:unit` tests the Worker, once in Node and once in Cloudflare's runtime. `npm test` tests the form.

## API

One address: `POST /api/newsletter/subscribe`, on the site's own host.

```json
{ "email": "name@example.com", "source": "journal", "token": "from Turnstile" }
```

Exactly these three fields. `source` is one of the list in `shared.ts`. At most 4096 bytes, as `application/json`.

| Status | Body | When |
|---|---|---|
| 202 | `{"ok":true}` | Passed on. **The same for a new address, a known one, one that waits for confirmation and one that left** |
| 400 | `{"error":"request"}` | Not JSON, or not these fields |
| 400 | `{"error":"email"}` | Not an address |
| 403 | `{"error":"origin"}` | Not from the site's own pages |
| 403 | `{"error":"challenge"}` | The token is wrong, too old, used, or made for another host or form |
| 404 | `{"error":"not_found"}` | Any other path |
| 405 | `{"error":"method"}` | Anything but POST. `Allow: POST` |
| 413 | `{"error":"size"}` | Too large, whether or not it says so |
| 415 | `{"error":"type"}` | Not `application/json` |
| 429 | `{"error":"busy"}` | Too many tries, from one place or for one mailbox. `Retry-After: 60` |
| 503 | `{"error":"unavailable"}` | Turnstile or beehiiv is down or odd, or a setting is missing |

There is nothing else: no list, export, sending, admin or health page. No CORS headers, so no other site can read an answer.

The checks run in this order, cheapest first: path, method, settings, origin, rate, type, size, fields, address,
Turnstile, beehiiv.

- **Address.** Spaces around it are removed and nothing else is changed. Letters, digits and the usual signs only.
  Addresses with accents before the `@`, quotes or a bare number as host are refused, although some of them exist.
- **Turnstile** must confirm the token, this host and the action `subscribe`. When it cannot be asked within 5 seconds, nobody
  gets in. The visitor's IP is not sent along, as [that is optional](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)
  and Cloudflare has seen it already.
- **beehiiv** gets 8 seconds. It is told `double_opt_override: off`, `reactivate_existing: false` and
  `send_welcome_email: false`, whatever the publication is set to, and where the sign-up came from.
  Fields: [Create subscription](https://developers.beehiiv.com/api-reference/subscriptions/create).

### What a stranger can still learn

The answers are the same for everyone, but the time they take is beehiiv's, and it may differ between a new address and a
known one. Hiding that would mean answering before beehiiv did, and then nobody would hear about failures. Measuring
it needs many tries, each with a new token, at ten a minute. beehiiv also does not document whether it ever refuses
an address it knows. If it did, the answer would be 503 instead of 202. That is one of the
[checks on staging](#checks-on-staging).

### Log

One line for each sign-up that got past path and method, such as `{"at":"newsletter","what":"refused_busy","status":429}`. Never an address,
token, IP, secret, or anything a visitor or a service sent. Cloudflare's own invocation logs are turned off, because
[they include request headers](https://developers.cloudflare.com/workers/observability/logs/workers-logs/), and with them the IP. Lines are kept
for at most 7 days.

| `what` | Meaning |
|---|---|
| `accepted` | beehiiv took it |
| `refused_...` | One of the answers above |
| `challenge_other_host`, `challenge_other_action` | A real token from somewhere else. Many of them: look closer |
| `challenge_unavailable` | Turnstile did not answer, or the secret is wrong |
| `provider_refused` | beehiiv said no. 401 or 403: the key. 404: the publication. 429: too many |
| `provider_timeout`, `provider_unreachable`, `provider_unclear` | beehiiv is slow, away or odd |
| `not_configured` | A secret or setting is missing |

## The form

- It appears once the shell has answered, in the middle below the two lines: a line, a framed field with an arrow in it, a note. With reduced motion it is there at once.
- **Turnstile** is asked for when someone first uses the form, and looks at them only when they send it.
  It stays out of sight unless it wants a person to press something. Then it shows under the form, with a word about it.
- Every try gets a new token, so an expired or used one is never sent twice.
- Each message takes the place of the note, and is read out. The typed address stays after an error.
- **The site key** depends on the host, because the same files go to staging and production. The list is in
  `workers/newsletter/src/shared.ts`. A host that is not in it says that signing up is not possible yet.
- Without JavaScript there is no form, only a sentence that it needs JavaScript.
- **Once the Journal is open** this view is gone, and the form with it. Its place is then at the end of
  the list of all writing, in `Catalog.astro`, with a source of its own in `SOURCES`.

## When something fails

| What | What visitors see |
|---|---|
| The Worker is down or not deployed | The site as ever. Signing up says that it did not work |
| Turnstile is down or blocked | The same, or that a content blocker may be in the way |
| beehiiv is down | The same. The address is not kept for later, so they have to try again |
| A secret is missing or wrong | The same. The log says `not_configured`, `challenge_unavailable` or `provider_refused` |

To stop sign-ups at once, remove the host's line in `shared.ts` and publish the site: the form then says it is
not possible yet. To stop them faster, delete the Worker's route in the Cloudflare dashboard.

## Setting it up

**Addresses are collected, and no email is sent**, not even one to confirm. To close it, set `OPEN` in
`workers/newsletter/src/shared.ts` to `false` and release the site: the page then says that signing up is not possible yet.

### Before the first newsletter

Not before the owner says so, and not before 1 January 2027.

1. Set `double_opt_override` in `beehiiv.ts` to `on` again, and correct the form's last message, `/privacy` and the tests with it.
2. Everyone who signed up before that never confirmed. Ask them once to confirm, and remove whoever does not.
3. A postal address and the right reply-to. See [below](#what-the-law-asks-for).

**Secrets are typed only into `wrangler secret put`, in one's own terminal. Never into a chat, a file, a GitHub variable or an
issue.** Everything here fits into free plans, as of 25 December 2026: Workers, Turnstile, and beehiiv's Free plan, which
[includes the API](https://www.beehiiv.com/pricing). Before the first key beehiiv checks the owner's identity.

### At beehiiv

- Welcome email and every automation off. The Worker asks for no email anyway. This covers every other way in.
- **Reply-to must be set.** Left empty, it is [the email of the account](https://www.beehiiv.com/support/article/12283814343831-how-to-set-or-change-your-publications-reply-to-address).
- A postal address in the footer. See [below](#what-the-law-asks-for).
- beehiiv's own sign-up forms and pages hidden or off, so there is one way in.
- Redirect after confirming: `https://d-ribeiro.com/journal`, once the site is open.

### Identifiers and credentials

| Name | Public? | Where it goes |
|---|---|---|
| Hosts: `staging.d-ribeiro.com`, `d-ribeiro.com` | Public | `routes` and `HOSTNAMES` in `workers/newsletter/wrangler.jsonc` |
| Turnstile **site key**, one for each | Public | `siteKeys` in `workers/newsletter/src/shared.ts` |
| Turnstile **secret key**, one for each | **Secret** | Worker secret `TURNSTILE_SECRET` |
| beehiiv **publication ID**, `pub_...` | Not secret, but nobody else needs it | Worker secret `BEEHIIV_PUBLICATION_ID` |
| beehiiv **API key**, one for each. Shown once | **Secret** | Worker secret `BEEHIIV_API_KEY` |

GitHub deploys the code, and never sees these values.

**The two widgets.** Mode **Managed**, pre-clearance **off** (it would set a cookie). A widget for the bare domain
[also works on its subdomains](https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/), staging
too. That cannot be narrowed. The Worker takes only tokens made for its own host.

**The API keys.** Only `subscriptions:write`, so that a stolen key cannot
[read or export the list](https://developers.beehiiv.com/welcome/create-an-api-key). On 25 December 2026 beehiiv's page offered
no choice of rights, only of the publication. So the key can do more than it needs: it is kept as a secret of the two Workers and nowhere else.

The commands are in the [runbook](runbook.md#first-setup). Wrangler refuses to deploy while a secret is missing.

### Staging and production

They share nothing at Cloudflare: two Workers, two widgets, two sets of secrets, two counters. At beehiiv the free plan has one
publication, so both write to the same list. Staging is tried before launch with the owner's own addresses only. Then
those subscribers and the staging key are deleted. Staging then answers 503, which shows the page's error state.

### In Cloudflare

- **Order:** the Worker first, then a site that uses it. The route is more specific than the site's own address, so
  [it goes first](https://developers.cloudflare.com/workers/configuration/routing/routes/).
- **Always Use HTTPS** on. The Worker refuses plain HTTP.
- **Bot Fight Mode** off: it sets
  [a cookie](https://developers.cloudflare.com/fundamentals/reference/policies-compliances/cloudflare-cookies/). The privacy notice says there are none.
- **A rate limiting rule** as a second fence: *Security > Security rules*, path equals `/api/newsletter/subscribe`,
  more than 10 requests in 10 seconds from one IP, block for 10 seconds. The free plan has
  [one such rule](https://developers.cloudflare.com/waf/rate-limiting-rules/), with exactly these periods. It counts for staging and production alike.

### Checks on staging

With the owner's own addresses. These are the things only the real services can answer.

- [ ] A new address is on the list, and gets no email at all
- [ ] Before the first newsletter, with confirming on again: one confirmation email, `pending` before the link is pressed and `active` after
- [ ] Answers for a new, a pending, an active and an unsubscribed address are all 202
- [ ] An unsubscribed address stays unsubscribed, and gets no email
- [ ] Whether a pending address gets a second email, and how soon. The same for `name+1@` and other spellings
- [ ] The unsubscribe link in an email works with one press
- [ ] The confirmation email arrives in Gmail and Outlook, not in spam, and shows the right sender, reply-to and postal address
- [ ] An export holds the dates of signing up and confirming
- [ ] The form with the real widget on a real phone, by day and by night

### An own sender domain

Not needed to begin, and it needs a paid plan. It would be a subdomain such as `news.d-ribeiro.com`, so that a problem there does not
touch the main one. beehiiv shows the records to add. In Cloudflare they must be *DNS only*, not proxied. **The strict record at
`_dmarc` stays as it is.** The subdomain gets its own, `_dmarc.news`, first with `p=none`, and stricter once the reports look right.

## Consent and leaving

- Signing up is a choice of its own: nothing is ticked in advance, and nothing depends on it. The sentence beside the form
  says what comes. Another kind of email needs another consent.
- For now an address is on the list at once, without proof that it belongs to whoever typed it. beehiiv keeps the date of signing up. Whether it also
  shows when someone confirmed is not in its documentation, and worth a look on staging.
- Who left stays out, also when someone types their address again. The form cannot tell them so without telling everyone.
  They write, as the privacy notice says, and are turned on again in beehiiv.
- **Asked to delete someone:** beehiiv > Subscribers > the person > arrow beside Unsubscribe > [Delete](https://www.beehiiv.com/support/article/12428610562327-managing-your-subscribers-on-beehiiv).
  That also forgets that they left, so say so when answering.

### What the law asks for

The American [CAN-SPAM rules](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business) ask for a postal address
in every marketing email, honest senders and subjects, and a way out that is honoured within 10 business days. beehiiv's
[own rules](https://www.beehiiv.com/aup) ask for the address in every email. It may be a post office box, or a private mailbox at a
registered agency. **No newsletter is sent before there is one.** Collecting addresses sends nothing. Readers in Europe or Brazil have
further rights, and the notice offers everyone the same: seeing, correcting and deleting. This is a reading of public pages, not legal advice.

### Privacy page

`/privacy` states facts about this site. Change it, and its date, together with what it describes:

- Visits are counted by Cloudflare Web Analytics, which [does not collect personal data](https://developers.cloudflare.com/web-analytics/about/)
  and [drops the IP address](https://developers.cloudflare.com/speed/observatory/rum-beacon/) at once
- The site sets no cookies. It keeps settings in `localStorage` and `sessionStorage`
- Turnstile loads when the form is used, and not before
- beehiiv may record opened emails and pressed links. If that can be turned off, the sentence goes
- What is kept: address, source and time

## Abuse

| What someone tries | What stops it |
|---|---|
| A script that signs up thousands | Turnstile for each try, ten tries a minute for each IP, two for each mailbox, and the WAF rule |
| Signing up somebody else | They get no email. Before the first newsletter everyone is asked to confirm. Spellings of one mailbox are counted together, two a minute. Over hours somebody patient could still cause a few, unless beehiiv holds them back: one of the checks on staging |
| Finding out who is subscribed | The same answer for everyone. See [what is left](#what-a-stranger-can-still-learn) |
| Using the form from another site | Origin, Sec-Fetch-Site, and the host inside the token |
| Using up beehiiv's limit, [30 requests a minute](https://developers.beehiiv.com/welcome/rate-limiting) on the free plan | Only slowed down: from many IPs, with many solved challenges, it would stop sign-ups for that time |

The limiter counts [for each Cloudflare location, and roughly](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/).
People behind one IP share it, such as a campus. An IPv6 network counts as one caller. The IP is only what is counted by, and is never
written down.

**A key leaked:** delete it in beehiiv, create another, type it in again. Turnstile's secret is
[rotated in the widget's settings](https://developers.cloudflare.com/turnstile/troubleshooting/rotate-secret-key/). Neither needs a new version of the site.

## Moving to another service

The site only knows `subscribe()`. The work is in the list, and in never writing to someone who left.

1. **Export** everyone from beehiiv, with every status: active, pending, inactive. By hand on every plan, through the API only on paid ones. Keep where and when they signed up. Look
   whether the file holds the date of confirming, and ask beehiiv for it if not. Store it encrypted, never in this repository.
2. **Those who left first.** Load everyone inactive into the new service's suppression list, before anyone else.
3. **Then the active ones**, as already confirmed, with their dates. **Do not ask them to confirm again**, and never
   write to those who left to ask whether they meant it.
4. **Leave pending ones out.** They never agreed.
5. **Dry run** with a handful of own addresses: signing up, confirming, leaving, signing up after leaving.
6. **Write the adapter:** one file beside `beehiiv.ts` that implements `Newsletter`, chosen in `index.ts`, with the
   same tests. It must send its own confirmation if the service has none. That can need a place to remember who was asked, which
   would be a new decision.
7. **Switch**, then export from beehiiv once more and carry over whoever joined or left in between.
8. Change the privacy notice. Delete the list at beehiiv, its keys and the exported files once nothing is missing.

## Sources

Read on 25 December 2026, besides those linked above: Turnstile's
[client-side rendering](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/),
[widget settings](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/widget-configurations/),
[content security policy](https://developers.cloudflare.com/turnstile/reference/content-security-policy/) and
[privacy addendum](https://www.cloudflare.com/turnstile-privacy-policy/), Workers'
[test harness](https://developers.cloudflare.com/workers/testing/test-harness/) and
[settings](https://developers.cloudflare.com/workers/wrangler/configuration/), and beehiiv's
[privacy policy](https://www.beehiiv.com/privacy) and [publications for each plan](https://www.beehiiv.com/support/article/14492955390871).
