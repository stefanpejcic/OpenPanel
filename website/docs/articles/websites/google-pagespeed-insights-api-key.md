---
title: How to Get a Google PageSpeed Insights API Key (Free)
sidebar_label: Google PageSpeed Insights API Key
description: "Create a free Google PageSpeed Insights API key in a few minutes, test it with curl, restrict it, fix the 'Quota exceeded' error, and add it to OpenPanel."
---

# How to Get a Google PageSpeed Insights API Key

A PageSpeed Insights API key is free, and you create it in the Google Cloud Console: enable the **PageSpeed Insights API** in a project, then go to **Credentials > Create credentials > API key**. It takes a few minutes and you don't need OpenPanel for it.

## Create the API key

1. Open the [PageSpeed Insights API page](https://console.cloud.google.com/apis/api/pagespeedonline.googleapis.com/) in the Google Cloud Console and select your project, or create a new one.
2. Click **Enable**.
3. Go to **Credentials > Create credentials > API key**.
4. Wait for the *"Creating API key…"* process to finish, then copy the key.

## Restrict the key

Anyone who has the key can use up your quota, so limit what it can do. Open the key under **Credentials** and set:

- **API restrictions:** allow only the *PageSpeed Insights API*.
- **Application restrictions:** for a key used by a server, allow only that server's IP address.

## Test the key

Replace `YOUR_API_KEY` and run:

```bash
curl "https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=https://example.com/&strategy=mobile&key=YOUR_API_KEY"
```

A working key returns JSON with a `lighthouseResult` section. The performance score is in `lighthouseResult.categories.performance.score`, from 0 to 1.

If you use the key in your own application, keep it out of the code, for example in an environment variable:

```bash
PAGESPEED_API_KEY=YOUR_API_KEY
```

## Do you need an API key?

For a test now and then, no: the API also works without a key. Google recommends a key for frequent or automated requests, because requests without one share a limit that is easily reached.

## Fix the "Quota exceeded" error

```
API Error: Quota exceeded for quota metric ‘Queries’ and limit ‘Queries per day’ of service ‘pagespeedonline.googleapis.com’ for consumer ‘project_number:583797351490’. Aborting due to API error.
```

This means the project behind the request has used its requests for the day. If you weren't using a key, create one and add it. If you were, check the usage on the API's **Quotas** page in the Google Cloud Console, and wait for the daily reset or request a higher limit.

In OpenPanel this can happen on servers with 100 or more websites, because **Site Manager** checks PageSpeed for every website daily. While the limit is reached, no PageSpeed data is shown. Adding your own key, as described below, solves it.

---

## Adding the API Key in OpenPanel

1. Go to **OpenPanel > Websites > Sites > [Select a website]**.
2. Click on **"Click to add PageSpeed Insights API key"** below the PageSpeed data section.
   ![add api key](/img/panel/v2/add_api_key.png)
3. Paste the API key you copied and click **Save**.
   ![add api key](/img/panel/v2/add_key.png)

> Once saved, the API key will be used for all websites under your account.

---

## Adding a Global API Key in OpenAdmin

Administrators can configure a global API key that will apply to all users who haven’t set their own key.

1. Go to **OpenAdmin > Settings > OpenPanel**.
2. Paste your API key in the **PageSpeed API key** field.
3. Click **Save changes**.

![admin key](/img/panel/v2/admin_add_key.png)

---

Once configured, the API key ensures PageSpeed data is correctly retrieved for all your websites without hitting Google’s quota limits.
