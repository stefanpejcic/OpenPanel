# Privacy Policy

OpenPanel is committed to protecting your privacy and any personal information you share with us. Accordingly, we have developed this privacy policy in order for you to understand how we collect, use, communicate, disclose and otherwise make use of personal information.

We have outlined our privacy policy below. It is recommended that you read this privacy policy carefully. If you have additional questions or would like further information on this topic, please feel free to contact us.

## About OpenPanel

OpenPanel is the controller for the processing of your personal data, as described in this privacy policy. Our company particulars are:

- OpenPanel, LLC.
- 131 Continental Dr
- Newark, Delaware

- Privacy Protection Team: [info@openpanel.com](mailto:info@openpanel.com)


## To whom does this privacy policy apply?

This privacy policy applies when you visit and use the OpenPanel website and OpenPanel products and get in touch with us through the website or otherwise. This privacy policy does not apply to the content and data processed, stored, or hosted by our customers using OpenPanel services.

## How do we use your personal data?

Below is an overview of the purposes for which OpenPanel processes your personal data. In this overview, OpenPanel indicates the personal data OpenPanel uses for a specific purpose, what the legal basis is for processing these data, and how long OpenPanel stores the data. To keep things organised, we have grouped everything by type of data stream.

### Legal bases: explanatory note

- Article 6.1(a) GDPR: This means that we process your personal data based on your consent.
- Article 6.1(b) GDPR: This means that we need your personal data to enter into a contract with you or to take steps at your request prior to entering into a contract.
- Article 6.1(f) GDPR: This means that we need your personal data for the purposes of a legitimate interest pursued by us or by a third party.

### Customers

When you enter into an agreement with OpenPanel, we have to collect and process certain personal data from you. We need your name, address information, telephone number, payment information, and your email address to process your order. If you have registered for our proactive monitoring tool, we will use your email address to inform you about disruption notifications from our data centers.

When paying by credit card we do not collect and store any payment information such as credit card numbers or verification codes. You disclose these only directly to the respective payment service provider. Additionally, If you pay via credit card we may ask you for:

- Copy front credit card (last 4 digits, exp. date, and visible, all other data should be hidden).

We delete these data as soon as you delete your user account with us or once the statutory retention period of 7 years for tax purposes expires. You can delete your user account with us by sending an e-mail to [info@openpanel.com](mailto:info@openpanel.com) with your deletion request. The legal basis for this processing is Art. 6.1(b) GDPR.

### Contact

To provide customer service, OpenPanel may collect your personal data to respond to your questions you submit through email or the contact form on the website, including helping you with any issues which may arise regarding our website and/or services. The data processed by OpenPanel for this purpose are your name, email address, IP address and the data you enter in the contact form or your message. The processing of these personal data is necessary for the purposes of the legitimate interests pursued by OpenPanel (Article 6.1(f) GDPR), namely being able to serve you efficiently and to optimize OpenPanel´s customer service. We may also contact you at a later moment about our services. Your personal data is stored for a period of 6 months after responding to your message or resolving your complaint.

### Newsletters

OpenPanel wishes to inform you on the developments of its products, if you have signed up for OpenPanel’s newsletters. If, at any moment, you do not wish to receive emails of OpenPanel anymore, you can unsubscribe by using the opt-out option that is provided in every email that OpenPanel sends you. You may also unsubscribe by sending an email to [info@openpanel.com](mailto:info@openpanel.com).

To subscribe you have to provide us with your email address. The processing thereof is necessary for the purposes of the legitimate interests pursued by OpenPanel (Article 6.1(f) GDPR), namely direct marketing. OpenPanel retains your e-mail address for as long as you are subscribed to the newsletter and not longer than 1 month after you unsubscribe.


### Servers running OpenPanel

OpenPanel runs on your own server and we have no access to it, to its websites or to the data of your users. A few features contact services we run, and those receive only the data described here. All of them except license checks and downloads can be [turned off](/docs/articles/security/outside-services/):

- **License checks** (`api.openpanel.com`): an Enterprise server sends its license key and public IP address, so we can confirm the license and bind it to that server. We keep license activity and update logs for as long as the license exists, and the server's IP address for as long as it is bound to the license (Article 6.1(b) GDPR).
- **Public IP lookup** (`ip.openpanel.com`): the server asks for its own public IP address, for example when adding a domain. We see the server's IP address in our access logs. If our service does not answer, the server asks `ifconfig.me`, a third-party service, instead. You can [use your own service](/docs/articles/dev-experience/selfhosted-ip-and-country-api/).
- **Country lookup** (`ip.openpanel.com/countrycode`): to show the country in the login history, on the dashboard and in login notifications, the server sends the IP address a user logged in from. It also looks up the country of its own IP address. We never receive the username or any other account data. We see the looked-up address and the server's IP address in our access logs. If our service does not answer, the server asks `api.country.is`, a third-party service, instead. You can [use your own service](/docs/articles/dev-experience/selfhosted-ip-and-country-api/).
- **WordPress vulnerability checks** (`api.openpanel.com/vulnerability`): the server sends the WordPress core version and the names of installed plugins and themes, never the domain or the content of the website. We see the server's IP address in our access logs.
- **Support dates** (`api.openpanel.com/eol`): to warn about versions that are no longer supported, the server asks about its operating system, PHP, Node.js and Python. We see the server's IP address in our access logs.
- **Public lists** (`api.openpanel.com/lists` and `virtual-patching.openpanel.com`): the server downloads the list of domain endings, the IP ranges of Cloudflare and firewall rules. We see the server's IP address in our access logs. The first two can be turned off in **OpenAdmin > Settings > OpenPanel > Privacy**.
- **Usage stats** (`api.openpanel.com/usage`, on by default): once a week the server sends totals about itself and a random ID: the number of users, resellers, plans, domains, websites and mailboxes, types and versions of websites and services, domain endings, the operating system and hardware size, its OpenPanel version, edition and enabled modules, and how many accounts used each module. Usernames, domains, email addresses, the hostname, IP addresses and the license key are not in the report, and we don't save the IP address with it. We use the reports to decide what to improve and delete them after 2 years. Administrators can [read the report and turn it off](/docs/articles/security/outside-services/#usage-stats), and users can leave their account out.
- **Website screenshots** (`api.openpanel.com/screenshots`): to show a picture of a website in the panel, the server sends its domain, and the server's IP address when the domain does not point there yet. Our service opens the website like a visitor and returns the image, which is stored on your server and not on ours. We see the domain and the server's IP address in our logs. You can [use your own service](/docs/articles/dev-experience/selfhosted-screenshots-api/).
- **Temporary links** (`preview.openpanel.org`, on by default): when a user opens a website through a temporary link, the request goes through our server to the OpenPanel server. We process the domain, the server's IP address, and the visitor's IP address and request data, only to deliver the page and protect the service from abuse. You can [use your own service](/docs/articles/dev-experience/selfhosted-temporary-links-api/).

The access logs of these services, including IP addresses, are deleted after at most 30 days. These services run on our servers at United Internet Ltd. in Serbia, behind Cloudflare. The legal basis is our legitimate interest in providing the features you use and keeping them secure (Article 6.1(f) GDPR), except for license checks, which are needed for your license (Article 6.1(b) GDPR).

In a cluster, the other servers ask the master server for this data first, so we usually see only the IP address of the master. License checks and usage stats are sent by each server.

### Third-party services used by OpenPanel

These services are not ours. OpenPanel contacts them directly from your server or from the user's browser, under their own privacy policies. They see the IP address that asks and the data listed here:

- **Google**: domains of websites, for their icons and for PageSpeed scores. Google Safe Browsing receives the addresses of websites only if you add its API key.
- **Docker Hub, Microsoft, GitHub and WordPress.org**: names of images and apps, for lists of versions, updates and installs.
- **Have I Been Pwned**: the first 5 characters of the SHA-1 hash of a new password, never the password.
- **Gravatar**: a hash of the user's email address, if you chose Gravatar for avatars.
- **Mail blocklists** (Spamhaus, SpamCop, Barracuda and others): the server's IP address, over DNS.
- **AI providers**: questions to the AI Assistant and the account data needed to answer them, only if you enable the assistant and add an API key.

The administrator of the server can [turn each of them off](/docs/articles/security/outside-services/), except downloads of updates and apps.

### Support and migrations

When you open a support ticket, we process your name, email address and what you write in the ticket, and the system report or server access you choose to give us. When we migrate accounts for you, or look into a problem on your server, we may see the data of your own customers on that server. We use it only for your request, as a processor on your behalf (Article 28 GDPR); server credentials are removed from the ticket once the work is done. If you need a data processing agreement, ask us through a ticket. Tickets are kept for as long as your account exists, so we can see the history of your requests (Article 6.1(b) GDPR).

### Website visits

When you visit the website, our hosting and content delivery providers process your IP address and request data to deliver the pages and protect them from abuse (Article 6.1(f) GDPR). If you accept cookies, Google Analytics and Google Ads also collect usage data and cookie identifiers so we can see how the website is used and which ads work (Article 6.1(a) GDPR). You can withdraw that consent at any time on the [Cookie Policy](/cookie-policy) page. Without consent, Google only receives cookieless signals that don't identify you.

## Does OpenPanel share your personal data?


OpenPanel uses the following service providers, who process personal data on our behalf:

| Provider | What for | Data | Location |
|---|---|---|---|
| Stripe, Inc. | Card payments | Name, email, billing address, payment details | United States |
| Mercury (Mercury Technologies, Inc., with its partner banks) | Payments by bank transfer | Name and the details on your payment | United States |
| United Internet Ltd. | Hosting of the client area (my.openpanel.com) and our email | Account, billing, license and support data, emails | Serbia |
| Cloudflare, Inc. | DNS, content delivery and protection of the website | IP address, request data | United States / global |
| GitHub, Inc. | Hosting of the website and of the public code repositories | IP address, request data | United States |
| Google LLC (Google Analytics, Google Ads) | Website statistics and measuring our ads | Usage data, cookie identifiers (only with your consent) | United States |

When you pay by bank transfer, no payment provider other than the banks involved processes your payment.

In addition, OpenPanel will provide your personal data to external parties, such as police and government institutions if OpenPanel is obliged to do so on the basis applicable laws and / or regulations or by means of a court order or a legal verdict, or has obtained consent from you for the provision to third parties.

## Does OpenPanel transfer your personal data outside the European Economic Area?

To comply with EU data protection laws around international data transfer, OpenPanel only allows its service providers outside the EEA to process your personal data in accordance with a contract entered into between the OpenPanel and the service provider, incorporating the European Commission’s Standard Contractual Clauses, which ensure that adequate data protection arrangements are in place (Article 46.1(c) GDPR). For more information on where and how the relevant document may be accessed or obtained, please contact us.



## What are your rights?

Under the GDPR, you have a number of rights with regard to your personal data and the processing thereof:

- **Right to access:** You have the right to obtain confirmation as to whether or not your personal data are being processed, and, if so, access to your personal data and additional information about the processing of your personal data.
- **Right to rectification:** you have the right to request the rectification of inaccurate personal data.
- **Right to be forgotten:** You have the right to ask us to erase your personal data (right to be forgotten) for example if the personal data are no longer necessary in relation to the purposes for which they were collected; or the personal data have been unlawfully processed.
- **Right to restriction:** You have the right to obtain restriction of processing of your personal data, for example when you have contested the accuracy of your personal data.
- **Data portability:** You have the right to receive your personal data which you have provided to us in a structured, commonly used and machine-readable format and have the right to transmit those data to another controller, where the processing is based on your consent or on a contract.
- **Right to object:** You have the right to object to processing of personal data which is based on our legitimate interests. We shall no longer process the personal data unless we demonstrate compelling legitimate grounds for the processing which override your interests, rights and freedoms or for the establishment, exercise or defence of legal claims; where personal data are processed for direct marketing purposes, you always have the right to object to processing of personal data for such marketing. In that case, we shall no longer process your personal data for such purposes.
- **Withdraw consent:** Where the processing of your personal data is based on your consent, you have the right to withdraw your consent at any time. The withdrawal of consent does not affect the lawfulness of processing based on consent before its withdrawal.

OpenPanel shall respond to your request without undue delay and in any event within one month of receipt of the request. That period may be extended by two further months where necessary, taking into account the complexity and number of the requests. OpenPanel shall inform you of any such extension within one month of receipt of the request, together with the reasons for the delay.

If OpenPanel does not take action on your request, OpenPanel shall inform you without delay and at the latest within one month of receipt of the request of the reasons for not taking action. In that case, you also have the right to lodge a complaint with the supervisory authority and to seek a judicial remedy.

## What are cookies and how does OpenPanel use them?

The website uses cookies for analytics and to measure our ads only if you accept them in the cookie banner; strictly necessary cookies and local storage are always used. See the [Cookie Policy](/cookie-policy) for every cookie, its purpose and duration, and to change your choice.

## Complaints
In case you suspect a breach of data protection legislation and the matter is not solved amicably between us in negotiations, you also have the right to lodge a complaint with a supervisory authority.


