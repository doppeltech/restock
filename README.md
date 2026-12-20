# Doppel Restock

**Back-in-stock emails for small Shopify stores.** Shoppers choose a sold-out variant and get one email when it becomes available. Your Google account runs the checks and sends the messages. Doppeltech charges no subscription and hosts no customer database.

[**Download the setup kit**](https://github.com/doppeltech/restock/releases/latest/download/doppel-restock.zip) · [Türkçe kurulum](README.tr.md) · [Releases](https://github.com/doppeltech/restock/releases)

| Storefront | Email |
| --- | --- |
| ![English notification form for the Sage variant of Arc Vase](docs/form-en.png) | ![Example email from Studio North with a link to the selected variant](docs/email-en.png) |

## Before you install

- Use one private [Google Apps Script](https://script.google.com/) project per store. The account needs permission to deploy a web app accessible to **Anyone**, send mail, run a timer and fetch public product pages.
- Use an English or Turkish Shopify storefront with public product pages, a working privacy policy and a theme that allows Custom Liquid or a snippet. The dialog needs JavaScript and a modern browser. No Shopify admin token is required.
- Start with a small catalog. The first release targets up to 50 variants per product, standard product handles and one domain. It uses [Shopify’s availability flag](https://shopify.dev/docs/api/ajax/reference/product). Products that accept orders at zero inventory can still appear available.
- This is a self-hosted integration. Plan for [Google quotas](https://developers.google.com/apps-script/guides/services/quotas), public endpoint abuse and your own privacy obligations. Read [operations and limits](docs/operations.md) before taking requests.

## Install

1. **Prepare a copy.** Duplicate your Shopify theme. Extract the [release ZIP](https://github.com/doppeltech/restock/releases/latest/download/doppel-restock.zip) and open `setup.html` locally. No Node.js or account sign-in is needed for the generator. Enter your canonical HTTPS store URL, sender name, reply address, language paths and a dark brand color. Keep the tab open.
2. **Create the service.** Sign into the Google account that should send the mail. Create a standalone Apps Script project and replace the contents of `Code.gs` with the first generated block. Save, select **setup**, run it once and review the permissions. The log should show the remaining recipient quota. Setup creates a five-minute trigger and sends no test mail.
3. **Deploy.** Choose **Deploy → New deployment → Web app**. Execute as **Me** and allow **Anyone**. Copy the public URL ending in `/exec` into the generator. Keep the editor and script properties private. If anonymous access is unavailable, the storefront cannot submit requests. [Google deployment guide](https://developers.google.com/apps-script/guides/web)
4. **Add the form.** In the duplicate theme’s product template, insert a **Custom Liquid** block below the buy buttons, outside the product form. Paste the second generated block and save. Alternatively, save it in `snippets/restock.liquid` and add `{% render 'restock', product: product %}` outside the product form in the product section. Use one method. Reload the full product preview after saving.
5. **Verify before publishing.** Use a dedicated test product with no waiting customers. Check the steps below in a private browser window. Disable duplicate stock widgets when you switch over. Leave any earlier service running for outstanding requests.

### Verify the whole path

1. Pick a sold-out variant. Submit your own address with consent. Confirm the success text and a single `watch:` entry under **Project Settings → Script Properties**.
2. Make that variant available. Inventory changes can affect the live store even in a theme preview. Use a test store or isolated product.
3. Wait for the automatic check. In **Executions**, look for a completed time-driven `checkStock`. Verify the inbox, language, sender and exact variant link. Restore the test stock. The request should disappear after the mail service accepts it.
4. On an all-in-stock product the block stays hidden. On a mixed product it lists sold-out options only. An explicit `?variant=` in the product URL preselects the matching sold-out option.

### Customize or contribute

The two installation files are [Code.gs](apps-script/Code.gs) and [restock.liquid](shopify/restock.liquid). For manual installation, edit `STORE`, then replace `PASTE_WEB_APP_URL_HERE` with your own public web app URL. Edit `TEXT` for the email copy and `--dr-accent` for the button. Never publish your configured files, customer records or deployment details in an issue.

With Node.js 22 and Chrome installed, run `npm ci --ignore-scripts`, `npm test` and `npm run test:ui`. Run `npm run build` to generate `dist/setup.html`. Tests simulate Shopify, Google services and delivery without contacting customers. See [contributing](CONTRIBUTING.md).

Released by Doppeltech under the [MIT License](LICENSE).
