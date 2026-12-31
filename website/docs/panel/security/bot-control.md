---
sidebar_position: 1.5
---

# AI & bot control

The **AI & bot control** page lets you decide what known AI crawlers can do on each of your websites, and shows who is hitting a website. Normal visitors and search engines like Googlebot and Bingbot are never affected.

It recognizes 59 [AI crawlers](#crawlers).

The page is available when the `bot_control` feature is enabled on your hosting plan.

## Policies

![AI & bot control page explaining the Allow, Rate-limit and Block policies, with a policy dropdown and a Who's hitting me button for each domain](/img/openpanel-screenshots/security/bot-control-list.png#gh-light-mode-only)
![AI & bot control page explaining the Allow, Rate-limit and Block policies, with a policy dropdown and a Who's hitting me button for each domain](/img/openpanel-screenshots/security/bot-control-list_dark.png#gh-dark-mode-only)

The page lists your domains with their traffic in the last 24 hours and their current policy:

- **Requests (24h)**, **AI crawlers** (with their share of all requests and the most active one) and **Blocked**. The numbers load after the page and are refreshed every 5 minutes. Click a column to sort by it.
- A warning icon marks the domains where AI crawlers that aren't blocked make up 30% or more of the requests, with at least 100 of them.

Pick one of three policies for each domain:

| Policy | What AI crawlers get |
|---|---|
| **Allow** | Normal access, the default. |
| **Rate-limit** | A limited number of requests per minute per crawler, over that HTTP `429`. The number is set by the server administrator, the page shows it in the **Rate-limit** label (10 by default). |
| **Block** | HTTP `403` on every request. |

The change is applied right away and the page stays open, so you can go on with the next domain. If the web server rejects it, nothing is changed and you see the reason.

To change several domains at once, select them, click **Change policy** at the bottom, pick the policy and confirm.

## AI crawlers on the list {#crawlers}

The policies apply to these 59 crawlers:

| Operator | User agents |
|---|---|
| Anthropic | ClaudeBot, Claude-Web, anthropic-ai, Claude-User, Claude-SearchBot |
| Amazon | Amazonbot, Amzn-SearchBot, Amzn-User, bedrockbot |
| Meta | Meta-ExternalAgent, Meta-ExternalFetcher, Meta-WebIndexer, FacebookBot |
| Moonshot AI | KimiBot, Kimi-User, Kimi-SearchBot, MoonshotBot |
| OpenAI | GPTBot, ChatGPT-User, OAI-SearchBot, OAI-AdsBot |
| ByteDance | Bytespider, TikTokSpider, DoubaoBot |
| Exa | ExaSearchBot, ExaBot, ExaUser |
| Google | Google-CloudVertexBot, Google-NotebookLM, Gemini-Deep-Research |
| Mistral | MistralAI-User, MistralAI-Index, MistralAI-Training |
| Alibaba | QwenBot, TongyiBot |
| Baidu | ERNIEBot, YiyanBot |
| Cohere | cohere-ai, cohere-training-data-crawler |
| Perplexity | PerplexityBot, Perplexity-User |
| xAI | GrokBot, xAI-Grok |
| Ai2 | AI2Bot |
| Common Crawl | CCBot |
| DeepSeek | DeepSeekBot |
| Diffbot | Diffbot |
| DuckDuckGo | DuckAssistBot |
| Firecrawl | FirecrawlAgent |
| Huawei | PanguBot |
| ImageSift | ImagesiftBot |
| img2dataset | img2dataset |
| Phind | PhindBot |
| Tavily | TavilyBot |
| Tencent | Hunyuan |
| Timpi | Timpibot |
| Webz.io | Omgilibot |
| You.com | YouBot |
| Any (scraping framework) | Scrapy |

## Who's hitting me

Click a domain or **Who's hitting me** to open its report, for the last hour, 24 hours or 7 days.

![Who's hitting me report for example.com with total requests, AI crawler hits, blocked or throttled hits, and the top bots, networks and URLs](/img/openpanel-screenshots/security/bot-control-report.png#gh-light-mode-only)
![Who's hitting me report for example.com with total requests, AI crawler hits, blocked or throttled hits, and the top bots, networks and URLs](/img/openpanel-screenshots/security/bot-control-report_dark.png#gh-dark-mode-only)

The report is built from the domain's access log and shows:

- **Total requests**, **AI crawler & scraper hits** and **AI crawlers blocked / throttled** (403 or 429 sent to an AI crawler). If other visitors also got 403 or 429, a note shows how many: those come from the site's per-IP rate limit or the WAF, not from bot control.
- **Top bots & user-agents** with the operator, category, hits and blocked hits.
- **Top networks & ASNs** with the number of IPs and hits from each network.
- **Top hit URLs** with total, bot and blocked hits.

You can change the domain's policy on the same page. If the domain had no visits yet, the page says no access log was found, the stats appear once the web server logs requests.

## API

The same is available through the [OpenPanel API](/docs/panel/api/#ai--bot-control): `GET /api/bot-control`, `POST /api/bot-control/<domain>` and `GET /api/bot-control/<domain>/stats`.
