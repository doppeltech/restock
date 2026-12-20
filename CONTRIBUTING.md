# Contributing

Use synthetic stores, products and email addresses in tests and screenshots. Keep deployment URLs, personal accounts and customer information out of commits and issues.

1. Install Node.js 22 and Google Chrome.
2. Run `npm ci --ignore-scripts`.
3. Run `npm test` for the simulated Apps Script lifecycle and `npm run test:ui` for the storefront and offline generator. Browser tests use intercepted requests and local fixtures.
4. Edit source files rather than generated files in `dist/`. Run `npm run build` to recreate the offline generator.
5. For UI changes, check both languages, keyboard navigation, a narrow viewport, mixed availability and a single default variant. For delivery changes, include a regression test for duplicate sends.

Keep the two installation files free of runtime package dependencies. Submit a pull request describing the store behavior and checks performed. Contributions use the project's MIT license.
