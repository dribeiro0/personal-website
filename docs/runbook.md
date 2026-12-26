# Runbook

What to do, step by step. Why it is so: [delivery.md](delivery.md). **Never put a secret into a chat, an issue, or a file in
Git.** Secrets are typed in two places only: GitHub's own page, and the terminal when `wrangler secret put` asks.

## First setup

**Nothing may exist at Cloudflare before Access guards it.** Everything here is free, apart from the domain.

What has to be there, in this order:

| | What | Where | Goes to |
|---|---|---|---|
| 1 | Two-factor sign-in, recovery codes kept safe | Cloudflare and GitHub | A password manager |
| 2 | **Access before the first Worker**: a Zero Trust organization on the Free plan, then an application for each hostname, without a path, that lets in only the owner. Or *Protect all Workers*, *All traffic* | *Zero Trust > Access controls*, or *Workers & Pages* | |
| 3 | A service token `release-check`, let in with a policy of the kind **Service Auth** | *Zero Trust > Access controls* | Secrets `ACCESS_CLIENT_ID`, `ACCESS_CLIENT_SECRET` |
| 4 | *Always Use HTTPS* on. *Email Address Obfuscation* off: it would rewrite the pages. *Web Analytics* stays on: it counts visits. *Bot Fight Mode* and *AI Labyrinth* off | The domain | |
| 5 | A Turnstile widget for each hostname | *Turnstile* | Site keys: `workers/newsletter/src/shared.ts`. Secret keys: below |
| 6 | The provider's key for each target | See [newsletter.md](newsletter.md#setting-it-up) | Below |
| 7 | The Workers and their addresses, made once by hand (below) | Terminal | |
| 8 | Every hostname opened in a private window. **Each must ask for a sign-in** | Browser | |
| 9 | One token for each target, with the role Editor on just its two Workers and nothing else | *Manage account > Account API tokens* | Secrets `CLOUDFLARE_STAGING_TOKEN`, `CLOUDFLARE_PRODUCTION_TOKEN`, each in the GitHub environment of its name where the plan allows |
| 10 | The account's ID, and the address | | Variables `CLOUDFLARE_ACCOUNT_ID`, and `SITE_URL` = `https://d-ribeiro.com` |
| 11 | A redirect rule from `www.d-ribeiro.com` to `https://d-ribeiro.com`, path and query kept, 301, and the proxied DNS record it needs: A, `www`, `192.0.2.0`. With the launch, not before: such rules run before Access | The domain, *Rules* | |

Step 7, once for `staging` and once for `production`. The first secret asks whether to create the Worker: yes.
Wrangler asks for each value and does not show it. Do not write it into the command, where the shell would remember it.

```sh
npm ci
npx wrangler login
npx wrangler secret put TURNSTILE_SECRET --config workers/newsletter/wrangler.jsonc --env staging
npx wrangler secret put BEEHIIV_API_KEY --config workers/newsletter/wrangler.jsonc --env staging
npx wrangler secret put BEEHIIV_PUBLICATION_ID --config workers/newsletter/wrangler.jsonc --env staging
npx wrangler deploy --env staging --assets tools/release/first
npx wrangler deploy --config workers/newsletter/wrangler.jsonc --env staging
npx wrangler logout
```

This is the one time something goes out from a computer: a Worker can only be created with rights to all Workers, and
such a token should not lie in GitHub. `tools/release/first` holds one empty page and nothing of the site.

The site goes first here, because it makes the hostname that the newsletter's route needs. Every release after that puts the
newsletter first. The site can also be set up alone, without the four lines of the newsletter: release only `site` then. **Whenever a hostname or route changes later**, the two lines with `deploy` are what applies it, followed by a release:
releases themselves never change addresses. `node tools/release/config.mjs` finds what does not fit.

## Release

1. *Actions > CI*: open the passed run on `main`. Its number is the last part of its address.
2. *Actions > Release > Run workflow*, branch `main`: `staging`, `site` or `both`, that number.
3. When it is green, look at staging yourself, on a phone too. Note the number of this Release run.
4. *Release* again: `production`, the same parts, the same CI number, the staging run's number, and the whole commit. The first job
   says which commit when it is left empty.

The page of the run names the new version and the one before it. **Keep the one before: it is the way back.**

If it stops, the last lines say why. What it means:

| It says | Then |
|---|---|
| Still missing: the secret… | Setup is not finished. Nothing was deployed |
| … is open to strangers | Access is off. **Turn it on first**, step 2. Nothing was deployed, if this was the step before *Deploy* |
| … is not the file that was released | If all pages: step 4. If a few: Cloudflare is still spreading it, run again. Else roll back |
| The check after *Deploy* failed otherwise | The new version **is** live. Roll back, then look for the reason |
| CI stops at *Audit dependencies*, and the fix is urgent | Someone published a new advisory. Update the package in the same pull request. If there is no fixed version, say so there, and leave that one check out until there is |
| Artifact not found | It is older than 60 days. Run CI on `main` anew by merging something, and release that |
| The artifact has repository … | It was packed before the repository got its present name. *Re-run all jobs* of that CI run, then release it again |

To look again at any time, without changing anything: `node tools/release/smoke.mjs https://...`, with `ACCESS_CLIENT_ID` and
`ACCESS_CLIENT_SECRET` in the environment, or `PROTECTED=false` after the launch.

## Roll back

*Actions > Rollback > Run workflow*: target, `site` or `newsletter`, and the version to go back to. It is on the page of the
release that went wrong, as the one before. It switches, then checks what is served.

- Both at once? **The site first**, then the newsletter, so that no page uses a newsletter that is not there.
- Without GitHub: Cloudflare, *Workers & Pages > the Worker > Deployments*, the three dots beside the version, *Rollback*.
- Cloudflare always keeps the 100 latest versions. Others may be deleted after 30 days.
- Secrets, routes, Access and settings of the domain do not go back. Neither do people who signed up.
- An open page may ask for a file that is gone. Reloading helps.
- Then correct `main`, by reverting the pull request, so that the next release does not bring it back.

### Rehearse it

**Done on 25 December 2026.** Again after every change to the release tools. Release two different commits to staging, one after the other. Roll
back to the first. The workflow compares every file with those of the first, so green means pages and files went back alike.

## Launch

Only with David's word, and with everything under *Now* in the [roadmap](../ROADMAP.md) done.

1. Merge the [launch switch](delivery.md#the-launch-switch), and release it to staging and production.
2. Cloudflare: *Zero Trust > Access controls > Applications*: delete the application for `d-ribeiro.com`. **Never** the one for
   staging. Then the record and the rule for `www`, step 11 above.
3. GitHub: variable `LAUNCHED` = `true`.
4. `PROTECTED=false node tools/release/smoke.mjs https://d-ribeiro.com`, and the site in a private window. With `NEWSLETTER=true`
   only once the newsletter is open: before that it rightly does not answer, and the check would fail.
5. Staging in a private window: it still asks for a sign-in.

To close it again: make that application anew, with the same two policies. That takes effect without a release.

## Changing keys

Once a year, when one runs out, and at once when one may have leaked. Always: make the new one, put it in place, try it,
delete the old one.

| Key | New one | Put in place | Try |
|---|---|---|---|
| Cloudflare tokens | *Account API tokens* | GitHub secret | Release or roll back staging |
| Access service token | *Service Tokens*, a second one, and add it to the policy. After a leak: *Rotate secret* with **Revoke immediately**, or the old one keeps working for a while | Both GitHub secrets | Release staging |
| beehiiv key | beehiiv's settings | `wrangler secret put BEEHIIV_API_KEY`, for each target. Active at once | Sign up with an address of your own |
| Turnstile secret | *Turnstile > the widget > Settings*, rotate | `wrangler secret put TURNSTILE_SECRET` | The same |

A rolled back newsletter has the secrets that version had. **After changing a key, do not roll back past the change.** And while an
earlier version is live, `wrangler secret put` refuses: release first, then change the key.

## When something is wrong

### A key has leaked

1. **Revoke it where it was made, first**, before finding out more. The site keeps running without any of the GitHub keys. Without
   the beehiiv key only signing up stops.
2. Look for what was done with it: Cloudflare *Manage Account > Audit log* and each Worker's *Deployments*, GitHub *Actions*,
   beehiiv's subscribers and posts.
3. After a Cloudflare token: roll back anything not made by you, and also change the newsletter's secrets, because someone who
   can replace its code can read them.
4. Make a new one, as above. If it was in Git, removing the commit does not help: it stays readable, and only revoking counts.
5. If someone may have seen subscribers' addresses, David decides what they are told. Write down when it was, and what is known.

### The newsletter's provider is down

The site is not affected, and signing up says it is not possible right now. Nothing has to be done. See the provider's status page.
If it lasts, or the Worker itself is broken, roll the newsletter back or leave it. Nobody is written to.

### The host is down

See [cloudflarestatus.com](https://www.cloudflarestatus.com). If the domain is with Cloudflare too, there is no quick way elsewhere, and
for a site of this size waiting is right. The kept files of any CI run are plain files that any host can serve, but
**without `_headers` and Access they are open to everyone**.

### Something is public that should not be

Close the site first: *Workers & Pages > the Worker > Access*, remove the exception that made it public. Then roll back, then look
for how it passed the check, and add that to `tools/release/artifact.mjs`.
