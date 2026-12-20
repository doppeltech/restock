# Operating a store installation

## Data flow

1. Liquid renders the product handle, localized variant labels and IDs. The browser submits the selected ID, handle, language, consent, email and an empty honeypot to the store's Apps Script web app. Shopify admin credentials are unnecessary.
2. The handler validates input and requests the [Shopify product JSON](https://shopify.dev/docs/api/ajax/reference/product) from the configured origin. It rejects redirects. Use the final canonical domain. Customer email addresses never go into the product URL.
3. Pending requests live in [Script Properties](https://developers.google.com/apps-script/guides/properties), accessible to project editors. Each randomly named `watch:` record contains the normalized address, language, handle, variant ID, creation time and consent version. Duplicate address and variant pairs keep their first language and expiry.
4. Every five minutes a trigger polls pending products. The selected variant must be available. The sender is the Google account that installed the trigger. The brand is a display name and the reply address is configurable. [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app) handles text and HTML. Recipients' mail clients may show a saved contact name.
5. Accepted sends are removed. Pending requests expire after 90 days during cleanup. A stopped trigger prevents scheduled cleanup. The merchant is responsible for privacy notices, account access, cancellations and data removal.

## Practical limits

There are 400 pending slots and 12 per normalized address. The handler allows 15 structurally valid requests per 60-second window across the store. A run fetches up to 20 product-language groups and attempts up to 20 recipients, subject to the account's remaining [quotas](https://developers.google.com/apps-script/guides/services/quotas). Groups rotate. Large backlogs, slow requests, exhausted quotas and outages can delay alerts. Short restocks between polls can be missed. Sending cannot reserve inventory or guarantee inbox delivery.

The POST address is public by design. The honeypot, consent check, limits and Shopify validation reduce accidental misuse. They cannot verify mailbox ownership or prevent targeted abuse or quota exhaustion. For a limited collection set `STORE.handles` to an allowlist and add the block only on matching templates. For high-risk or high-volume use, add address verification and abuse protection before accepting traffic. Never put credentials, customer data, private keys or an editor link in the theme.

Use the same public product handles in every language. The stock check runs from Google's network without shopper-specific market cookies. Stores with regional inventories, alternate domains, translated handles, password pages or special preorder rules should test each route. Language prefixes such as `/en-gb` can be set in `STORE.paths`. The form recognizes primary language codes en and tr. Include only languages your site serves. The product handle pattern accepts lowercase ASCII letters, numbers, underscores and hyphens.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Missing button | Check for a sold-out option, language, full page reload, placement outside other forms and a standard public URL of the form `https://script.google.com/macros/s/ID/exec`. Check whether theme scripts remove inline JavaScript. |
| Cannot save | Test the anonymous deployment and product URL. Check Apps Script executions, current deployment version, quota and the shop's content security policy for Google redirects. A browser opening the URL with GET does not test the POST handler. |
| No mail | Confirm the selected ID, language route and `available` on the public product JSON. Check time-driven executions, account quota and junk mail. If a product is renamed or removed, review stale entries. |
| A record contains `claimed` | A send may have succeeded before a timeout. Check delivery evidence first. The service skips it to avoid duplicates. Remove the claim only when failure is confirmed. |
| Customer requests cancellation | Locate the matching address and variant in Script Properties and remove only the matching `watch:` entry. Avoid editing during a send. There is no automatic unsubscribe portal. |

## Updates and removal

Keep one project and one trigger owner per store. Save a private backup of your configuration. For updates, preserve the same origin, paths and customer records. Replace the service, save, run setup as the same owner and edit the active deployment to use a new version. Keep the existing URL. Test on an unpublished theme before switching. The installed trigger runs saved code, so check compatibility with existing requests before editing.

Remove the theme block to stop signups and archive the web deployment to stop direct submissions. Let outstanding requests finish or resolve them according to store policy. Remove the timer and clear retained records when finished. A theme rollback alone does not stop the timer.
