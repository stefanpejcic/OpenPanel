---
title: "How to Block AI Bots on Nginx, Apache and WordPress (GPTBot, ClaudeBot, Bytespider and More)"
description: "Block or rate-limit AI crawlers like GPTBot, ClaudeBot, PerplexityBot, Bytespider and CCBot on Nginx, Apache and WordPress: robots.txt rules, user-agent blocking, rate limiting with HTTP 429, how to see which bots hit your site, and how to keep AI search traffic while blocking AI training bots."
slug: block-ai-bots-nginx-apache-wordpress
authors: stefanpejcic
tags: [AI bots, GPTBot, ClaudeBot, Nginx, Apache, WordPress, robots.txt, Security, Tutorial]
hide_table_of_contents: false
---

**Short answer:** to block AI bots, first add `Disallow` rules for their user agents to `robots.txt`, which the big AI companies follow. To actually enforce it, return HTTP `403` to those user agents in the web server: a `map` in Nginx, a `RewriteRule` in Apache or `.htaccess`, or a matcher in Caddy. If you only want fewer requests, not none, rate-limit the crawlers with HTTP `429` instead. Block AI *training* bots, but think twice before blocking AI *search* bots, or your site disappears from AI answers.

This guide shows each way, with configs you can copy, how to see which bots actually hit your site, and how to test that the block works.

<!-- truncate -->

## Which AI bots crawl your site?

Not all AI bots do the same thing. Some collect content to train models, some fetch pages to answer a search, and some open a page because a user asked a chatbot about it:

| User agent | Operator | What it does |
|---|---|---|
| `GPTBot` | OpenAI | Collects content for model training |
| `OAI-SearchBot` | OpenAI | Indexes pages for ChatGPT search |
| `ChatGPT-User` | OpenAI | Opens a page when a ChatGPT user asks for it |
| `OAI-AdsBot` | OpenAI | Checks pages advertised in ChatGPT |
| `ClaudeBot`, `Claude-Web`, `anthropic-ai` | Anthropic | Training and fetching for Claude |
| `Claude-SearchBot` | Anthropic | Indexes pages for search in Claude |
| `Claude-User` | Anthropic | Opens a page when a Claude user asks for it |
| `PerplexityBot` | Perplexity | Indexes pages for Perplexity answers |
| `Perplexity-User` | Perplexity | Opens a page when a user asks for it |
| `ExaSearchBot`, `ExaBot`, `ExaUser` | Exa | Search for AI apps and agents |
| `MistralAI-User`, `MistralAI-Index`, `MistralAI-Training` | Mistral | Fetching, search and training for Mistral's assistant and models |
| `GrokBot`, `xAI-Grok` | xAI | Crawls for Grok |
| `Google-CloudVertexBot`, `Google-NotebookLM`, `Gemini-Deep-Research` | Google | Fetching for Google's AI products, not for Google Search |
| `Bytespider`, `TikTokSpider`, `DoubaoBot` | ByteDance | Collects content for model training and the Doubao assistant |
| `DeepSeekBot` | DeepSeek | Collects content for model training |
| `KimiBot`, `MoonshotBot`, `Kimi-SearchBot`, `Kimi-User` | Moonshot AI | Training, search and fetching for Kimi |
| `QwenBot`, `TongyiBot`, `Hunyuan`, `ERNIEBot`, `YiyanBot`, `PanguBot` | Alibaba, Tencent, Baidu, Huawei | Training and fetching for their models and assistants |
| `CCBot` | Common Crawl | Builds an open web archive used to train many models |
| `Amazonbot`, `Amzn-SearchBot`, `Amzn-User`, `bedrockbot` | Amazon | Crawls for Alexa, Amazon Bedrock and other Amazon services |
| `Meta-ExternalAgent`, `Meta-ExternalFetcher`, `Meta-WebIndexer`, `FacebookBot` | Meta | Training and fetching for Meta AI |
| `Diffbot`, `Omgilibot`, `cohere-ai`, `cohere-training-data-crawler`, `YouBot`, `DuckAssistBot`, `Timpibot`, `AI2Bot`, `FirecrawlAgent`, `TavilyBot`, `PhindBot`, `ImagesiftBot`, `img2dataset` | Various | AI data, search and answer services |
| `Scrapy` | Any | A popular scraping framework, often used to collect training data |

Googlebot and Bingbot are not on the list. They are the regular search engine crawlers, and blocking them removes your site from Google and Bing.

### Training bots vs search bots

Before you block everything, decide what you want:

- **Block training bots** (`GPTBot`, `ClaudeBot`, `Bytespider`, `CCBot`, `Meta-ExternalAgent`, `DeepSeekBot`, `MistralAI-Training`) if you don't want your content used to train models. You lose nothing in search.
- **Keep search bots** (`OAI-SearchBot`, `Claude-SearchBot`, `PerplexityBot`, `ChatGPT-User`, `Claude-User`, `Perplexity-User`) if you want your site to show up and be linked in ChatGPT, Claude, Perplexity and other AI answers. More and more traffic comes from them.
- **Rate-limit** everything if the problem is load, not content. Some crawlers send hundreds of requests a minute, and on a small server that's enough to slow down the site for real visitors.

## Step 1: See which bots are hitting your site

Check the access log before you change anything, so you know which bots come, how often and which URLs they load.

In [OpenPanel](/), open **Security > AI & bot control** and click **Who's hitting me** next to a domain. The report covers the last hour, 24 hours or 7 days and shows the total requests, how many came from AI crawlers, the top bots and user agents, the top networks and the most-hit URLs:

![Who's hitting me report for example.com with total requests, AI crawler hits, blocked or throttled hits, and the top bots, networks and URLs](/img/openpanel-screenshots/security/bot-control-report.png#gh-light-mode-only)
![Who's hitting me report for example.com with total requests, AI crawler hits, blocked or throttled hits, and the top bots, networks and URLs](/img/openpanel-screenshots/security/bot-control-report_dark.png#gh-dark-mode-only)

From the terminal, count the requests per AI bot in an Nginx or Apache access log:

```bash
grep -oiE 'GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-Web|anthropic-ai|PerplexityBot|Perplexity-User|Bytespider|CCBot|Amazonbot|Meta-External(Agent|Fetcher)|Meta-WebIndexer|FacebookBot|Diffbot|Omgilibot|cohere-ai|YouBot|DuckAssistBot|Timpibot|Scrapy|Claude-User|Claude-SearchBot|OAI-AdsBot|ExaSearchBot|ExaBot|ExaUser|MistralAI-User|MistralAI-Index|MistralAI-Training|DeepSeekBot|KimiBot|Kimi-User|Kimi-SearchBot|MoonshotBot|QwenBot|TongyiBot|Hunyuan|ERNIEBot|YiyanBot|TikTokSpider|DoubaoBot|PanguBot|GrokBot|xAI-Grok|Amzn-SearchBot|Amzn-User|bedrockbot|Google-CloudVertexBot|Google-NotebookLM|Gemini-Deep-Research|AI2Bot|cohere-training-data-crawler|FirecrawlAgent|TavilyBot|PhindBot|ImagesiftBot|img2dataset' \
    /var/log/nginx/access.log | sort | uniq -c | sort -rn
```

On Apache the log is usually `/var/log/apache2/access.log` (Debian, Ubuntu) or `/var/log/httpd/access_log` (AlmaLinux, Rocky Linux). To see the top user agents of all visitors, not only AI bots, with the standard combined log format:

```bash
awk -F'"' '{print $6}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head -20
```

## Step 2: Ask them to stay away with robots.txt

`robots.txt` is a request, not a lock. OpenAI, Anthropic, Perplexity, Common Crawl and Google document that their crawlers follow it, but nothing forces a crawler to read it, and some don't. It's still the first step, because it costs nothing and covers the crawlers that behave.

To block AI training bots but keep search bots and regular search engines, put this in `robots.txt` in the root of the site:

```text title="robots.txt"
User-agent: GPTBot
User-agent: ClaudeBot
User-agent: anthropic-ai
User-agent: Bytespider
User-agent: CCBot
User-agent: Meta-ExternalAgent
User-agent: Diffbot
User-agent: Omgilibot
User-agent: cohere-ai
User-agent: Timpibot
User-agent: cohere-training-data-crawler
User-agent: MistralAI-Training
User-agent: DeepSeekBot
User-agent: KimiBot
User-agent: MoonshotBot
User-agent: QwenBot
User-agent: Hunyuan
User-agent: ERNIEBot
User-agent: PanguBot
User-agent: TikTokSpider
User-agent: DoubaoBot
User-agent: xAI-Grok
User-agent: AI2Bot
User-agent: img2dataset
Disallow: /

User-agent: Google-Extended
User-agent: Applebot-Extended
Disallow: /

User-agent: *
Allow: /
```

`Google-Extended` and `Applebot-Extended` are not separate crawlers. They are tokens that tell Google and Apple not to use your content for their AI models, while Googlebot and Applebot keep indexing the site for search.

In OpenPanel, create or edit `robots.txt` in the site's folder with the [File Manager](/docs/panel/files/#edit-file). On other servers, use any editor.

On **WordPress**, check whether a real `robots.txt` file exists in the site's folder. If it doesn't, WordPress serves a virtual one, and SEO plugins like Yoast or Rank Math let you edit it in wp-admin. A real file in the folder always wins over the virtual one.

## Step 3: Block or rate-limit AI bots in the web server

To make sure the bots get nothing, refuse their requests in the web server. They get HTTP `403 Forbidden`, or `429 Too Many Requests` if you only limit them, and never reach PHP or WordPress, so they cost almost no CPU.

### In OpenPanel

Go to **Security > AI & bot control** and pick a policy for each domain:

![AI & bot control page explaining the Allow, Rate-limit and Block policies, with a policy dropdown and a Who's hitting me button for each domain](/img/openpanel-screenshots/security/bot-control-list.png#gh-light-mode-only)
![AI & bot control page explaining the Allow, Rate-limit and Block policies, with a policy dropdown and a Who's hitting me button for each domain](/img/openpanel-screenshots/security/bot-control-list_dark.png#gh-dark-mode-only)

| Policy | What AI crawlers get |
|---|---|
| **Allow** | Normal access, the default |
| **Rate-limit** | A set number of requests per minute per crawler (10 by default), over that HTTP `429` |
| **Block** | HTTP `403` on every request |

The change applies right away, no config files or restarts. It covers all the crawlers from the table above, and Googlebot, Bingbot and normal visitors are never affected. Because the rule runs in the proxy in front of the site, it works the same for WordPress, any other PHP app, Node.js or a static site, and whether the site runs on Nginx, Apache, OpenResty or OpenLiteSpeed.

The rate limit is counted per crawler and per domain, and it's keyed on the user agent, not the IP address, since crawlers come from hundreds of addresses. GPTBot reaching its limit on one site doesn't slow down ClaudeBot, or GPTBot on your other sites.

Server administrators can set the policy for every domain on the server at once, and change the requests-per-minute limit, under [Security > AI & Bot Control](/docs/admin/security/bot-control/) in OpenAdmin. Resellers can do the same for their own users' domains.

### Nginx

Add a `map` in the `http` block, for example in `/etc/nginx/conf.d/ai-bots.conf`, so the list is in one place:

```nginx title="/etc/nginx/conf.d/ai-bots.conf"
map $http_user_agent $is_ai_bot {
    default 0;
    ~*(GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-Web|anthropic-ai|PerplexityBot|Perplexity-User|Bytespider|CCBot|Amazonbot|Meta-ExternalAgent|Meta-ExternalFetcher|Meta-WebIndexer|FacebookBot|Diffbot|Omgilibot|cohere-ai|YouBot|DuckAssistBot|Timpibot|Scrapy|Claude-User|Claude-SearchBot|OAI-AdsBot|ExaSearchBot|ExaBot|ExaUser|MistralAI-User|MistralAI-Index|MistralAI-Training|DeepSeekBot|KimiBot|Kimi-User|Kimi-SearchBot|MoonshotBot|QwenBot|TongyiBot|Hunyuan|ERNIEBot|YiyanBot|TikTokSpider|DoubaoBot|PanguBot|GrokBot|xAI-Grok|Amzn-SearchBot|Amzn-User|bedrockbot|Google-CloudVertexBot|Google-NotebookLM|Gemini-Deep-Research|AI2Bot|cohere-training-data-crawler|FirecrawlAgent|TavilyBot|PhindBot|ImagesiftBot|img2dataset) 1;
}
```

Then, in the `server` block of each site you want to protect:

```nginx
if ($is_ai_bot) {
    return 403;
}
```

To **rate-limit** instead of block, key a `limit_req_zone` on the user agent of AI bots only. Requests with an empty key are not counted, so normal visitors aren't limited:

```nginx title="/etc/nginx/conf.d/ai-bots.conf"
map $http_user_agent $ai_bot_key {
    default "";
    ~*(GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-Web|anthropic-ai|PerplexityBot|Perplexity-User|Bytespider|CCBot|Amazonbot|Meta-ExternalAgent|Meta-ExternalFetcher|Meta-WebIndexer|FacebookBot|Diffbot|Omgilibot|cohere-ai|YouBot|DuckAssistBot|Timpibot|Scrapy|Claude-User|Claude-SearchBot|OAI-AdsBot|ExaSearchBot|ExaBot|ExaUser|MistralAI-User|MistralAI-Index|MistralAI-Training|DeepSeekBot|KimiBot|Kimi-User|Kimi-SearchBot|MoonshotBot|QwenBot|TongyiBot|Hunyuan|ERNIEBot|YiyanBot|TikTokSpider|DoubaoBot|PanguBot|GrokBot|xAI-Grok|Amzn-SearchBot|Amzn-User|bedrockbot|Google-CloudVertexBot|Google-NotebookLM|Gemini-Deep-Research|AI2Bot|cohere-training-data-crawler|FirecrawlAgent|TavilyBot|PhindBot|ImagesiftBot|img2dataset) $http_user_agent;
}

limit_req_zone $ai_bot_key zone=ai_bots:10m rate=10r/m;
```

```nginx
# in the server block
limit_req zone=ai_bots burst=5 nodelay;
limit_req_status 429;
```

Test the config and reload:

```bash
nginx -t && systemctl reload nginx
```

### Apache and .htaccess

With `mod_rewrite`, add this to the site's virtual host, or to `.htaccess` in the site's root folder (above the WordPress rules, if it's a WordPress site):

```apache title=".htaccess"
<IfModule mod_rewrite.c>
    RewriteEngine On
    RewriteCond %{HTTP_USER_AGENT} (GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-Web|anthropic-ai|PerplexityBot|Perplexity-User|Bytespider|CCBot|Amazonbot|Meta-ExternalAgent|Meta-ExternalFetcher|Meta-WebIndexer|FacebookBot|Diffbot|Omgilibot|cohere-ai|YouBot|DuckAssistBot|Timpibot|Scrapy|Claude-User|Claude-SearchBot|OAI-AdsBot|ExaSearchBot|ExaBot|ExaUser|MistralAI-User|MistralAI-Index|MistralAI-Training|DeepSeekBot|KimiBot|Kimi-User|Kimi-SearchBot|MoonshotBot|QwenBot|TongyiBot|Hunyuan|ERNIEBot|YiyanBot|TikTokSpider|DoubaoBot|PanguBot|GrokBot|xAI-Grok|Amzn-SearchBot|Amzn-User|bedrockbot|Google-CloudVertexBot|Google-NotebookLM|Gemini-Deep-Research|AI2Bot|cohere-training-data-crawler|FirecrawlAgent|TavilyBot|PhindBot|ImagesiftBot|img2dataset) [NC]
    RewriteRule .* - [F,L]
</IfModule>
```

`[F]` returns `403 Forbidden`, and `[NC]` makes the match case-insensitive. A change in `.htaccess` applies on the next request. A change in the virtual host needs a reload:

```bash
apachectl configtest && systemctl reload apache2    # httpd on AlmaLinux and Rocky Linux
```

Apache has no built-in rate limit per user agent, so for rate limiting put Nginx, Caddy or a CDN in front of it.

### Caddy

In the site block of the `Caddyfile`:

```text title="Caddyfile"
example.com {
    @aibots header_regexp User-Agent (?i)(GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-Web|anthropic-ai|PerplexityBot|Perplexity-User|Bytespider|CCBot|Amazonbot|Meta-ExternalAgent|Meta-ExternalFetcher|Meta-WebIndexer|FacebookBot|Diffbot|Omgilibot|cohere-ai|YouBot|DuckAssistBot|Timpibot|Scrapy|Claude-User|Claude-SearchBot|OAI-AdsBot|ExaSearchBot|ExaBot|ExaUser|MistralAI-User|MistralAI-Index|MistralAI-Training|DeepSeekBot|KimiBot|Kimi-User|Kimi-SearchBot|MoonshotBot|QwenBot|TongyiBot|Hunyuan|ERNIEBot|YiyanBot|TikTokSpider|DoubaoBot|PanguBot|GrokBot|xAI-Grok|Amzn-SearchBot|Amzn-User|bedrockbot|Google-CloudVertexBot|Google-NotebookLM|Gemini-Deep-Research|AI2Bot|cohere-training-data-crawler|FirecrawlAgent|TavilyBot|PhindBot|ImagesiftBot|img2dataset)
    respond @aibots 403

    # the rest of the site config
}
```

Then reload with `caddy reload --config /etc/caddy/Caddyfile`.

### WordPress without server access

If you're on shared hosting and can't edit the server config, the `.htaccess` rules above work on any Apache or LiteSpeed host. Security plugins with a firewall can also block user agents, but the request still loads PHP and WordPress before it's refused, so it saves much less CPU than a block in the web server.

## Step 4: Test that the block works

Send a request with a bot's user agent and look at the status code:

```bash
curl -I -A "GPTBot" https://example.com/
```

With a block you should get `HTTP/2 403`. Then check that normal visitors and Googlebot still get in:

```bash
curl -I https://example.com/
curl -I -A "Googlebot" https://example.com/
```

Both should return `200`. For a rate limit, send more requests than the limit and look for `429`:

```bash
for i in $(seq 1 20); do curl -s -o /dev/null -w "%{http_code}\n" -A "ClaudeBot" https://example.com/; done
```

In OpenPanel, the **Who's hitting me** report shows the blocked and throttled requests in **AI crawlers blocked / throttled**, so you can see the policy working over the next days.

## What a user-agent block doesn't stop

A user agent is just a text the client sends, and anyone can change it. Blocking by user agent stops the crawlers that identify themselves honestly, which includes all the big AI companies. It doesn't stop scrapers that pretend to be a normal browser.

For those, look at behavior instead of names:

- **Per-IP rate limits** stop a single address from sending too many requests, whatever it calls itself.
- **A WAF** blocks requests that look like attacks or automated tools.
- **Blocking networks**: if the report shows a flood from one cloud provider's network, you can block that range in the firewall.

In OpenPanel, the per-IP rate limit, the [WAF](/docs/panel/security/waf/) and the [IP Blocker](/docs/panel/security/ip-blocker/) cover these, and the **Top networks & ASNs** table in the report shows where the traffic comes from.

## Frequently asked questions

### Does blocking AI bots hurt my Google rankings?

No. Googlebot is a separate crawler and isn't on the AI bot list. To keep Google from using your content for Gemini, add `Google-Extended` to `robots.txt`. It doesn't affect Google Search.

### Should I block GPTBot and ClaudeBot?

If you don't want your content used for training, yes, they are training crawlers. If you want to appear in ChatGPT and Claude answers, keep `OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot` and `Claude-User` allowed, since they are the ones that fetch pages for answers.

### Is robots.txt enough to block AI bots?

For the major AI companies, mostly yes, they document that they follow it. It's still voluntary, so to be sure, block the user agents in the web server as well.

### Do AI bots slow down my website?

They can. Some crawlers send many requests a minute and load pages that are not cached, like search results and filters. On a small server or a WooCommerce shop, that's enough to slow down real visitors. Rate-limiting them with HTTP `429` keeps the load down without blocking them completely.

### What's the difference between 403 and 429 for bots?

`403 Forbidden` says "you're not allowed here", and well-behaved crawlers stop trying. `429 Too Many Requests` says "slow down", and crawlers retry later at a lower rate. Use 403 to block and 429 to throttle.

### How do I block AI bots on all websites on a server at once?

In Nginx and Caddy, put the rule in a shared include that every site imports. In OpenPanel, the administrator can pick a policy for all domains at once on the [AI & Bot Control](/docs/admin/security/bot-control/) page in OpenAdmin.

## Summary

To control AI bots, check your access log first, ask them to stay away in `robots.txt`, and enforce it in the web server with a `403` block or a `429` rate limit. Block the training crawlers if you don't want your content in AI models, keep the search crawlers if you want to show up in AI answers, and test with `curl` that real visitors and Googlebot still get in.

With [OpenPanel](/), all of it is one dropdown per website: **Allow**, **Rate-limit** or **Block**, with a report that shows which bots, networks and URLs are hitting each site. No config files to edit, and it works the same for every site on the server.

If your site is behind Cloudflare, also make sure bots can't go around it: [is your origin IP leaking?](/blog/cloudflare-origin-ip-leak)
