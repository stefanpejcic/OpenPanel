---
sidebar_label: "Screenshots API"
---

# How to Self-Host the Website Screenshots API

[OpenPanel SiteManager](/docs/panel/applications/) displays a website screenshot for each website. By default our service at `api.openpanel.com/screenshots` makes them, and the images are stored on your server.

## Remote API

To use a custom api instead, update the setting using: `opencli config update screenshots <url_of_your_remote_service>`

With the default value, `local`, or an empty one, our service is used.

To setup your own screenshots API:

1. Deploy: [![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fstefanpejcic%2Fscreenshot-v2%2F&project-name=openpanel-screenshots-api&repository-name=openpanel-screenshots-api) [![Deploy to netlify Vercel](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https%3A%2F%2Fgithub.com%2Fstefanpejcic%2Fscreenshot-v2%2F&project-name=openpanel-screenshots-api&repository-name=openpanel-screenshots-api)
2. Configure your custom domain
3. Update OpenPanel to use it, example if domain is `screenshots-v2.openpanel.com` then run:
   ```
   opencli config update screenshots http://screenshots-v2.openpanel.com/api/screenshot
   ```

## Turn it off

To make no screenshots at all, turn off **Website screenshots** in [OpenAdmin > Settings > OpenPanel > Privacy](/docs/admin/settings/openpanel/#privacy). See [all outside services](/docs/articles/security/outside-services/).
