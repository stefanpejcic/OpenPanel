import React from "react";
import { FooterDiscordIcon } from "./icons/footer-discord";
import { FooterGithubIcon } from "./icons/footer-github";
import { FooterTwitterIcon } from "./icons/footer-twitter";
import { FooterLinkedinIcon } from "./icons/footer-linkedin";
import { FooterRedditIcon } from "./icons/footer-reddit";
import { NewBadgeIcon } from "./icons/popover";

export const menuItems = [
    {
        label: "Resources",
        items: [
            {
                label: "OpenPanel Docs",
                href: "/docs/panel/intro/",
            },
            {
                label: "OpenAdmin Docs",
                href: "/docs/admin/intro/",
            },
            {
                label: "How-to Guides",
                href: "/docs/category/introduction/",
            },
            {
                label: "Terminal commands",
                href: "/docs/opencli/intro/",
            },    
            {
                label: "OpenPanel API",
                href: "/docs/panel/api/",
            },
            {
                label: "OpenAdmin API",
                href: "/docs/admin/api/",
            },
            {
                label: "Resource Calculator",
                href: "/calculator/",
            },
            {
                label: "Install Command",
                href: "/install",
            },
        ],
    },
    {
        label: "Product",
        items: [
            {
                label: "Compare editions",
                href: "/pricing/#compare",
            },
            {
                label: "Partner / NOC Pricing",
                href: "/licenses-for-partners",
            },
            {
                label: "Features",
                href: "/features",
            },
            {
                label: "Mobile App",
                href: "/features/mobile",
                icon: <NewBadgeIcon />,
            },
            {
                label: "Live Preview",
                href: "/demo",
            },
            {
                label: "Roadmap",
                href: "/roadmap",
            },
            {
                label: "Changelog",
                href: "/docs/changelog/intro/",
            },
        ],
    },
    {
        label: "Compare",
        items: [
            {
                label: "cPanel VS OpenPanel",
                href: "/cpanel-alternative",
            },
            {
                label: "Plesk VS OpenPanel",
                href: "/plesk-alternative",
            },
            {
                label: "DirectAdmin VS OpenPanel",
                href: "/directadmin-alternative",
            },
            {
                label: "CyberPanel VS OpenPanel",
                href: "/cyberpanel-alternative",
            },
            {
                label: "Enhance VS OpenPanel",
                href: "/enhance-alternative",
            },
        ],
    },
    {
        label: "Company",
        items: [
            {
                label: "About",
                href: "/about",
            },
            {
                label: "Blog",
                href: "/blog",
            },
            {
                label: "Contact",
                href: "mailto:info@openpanel.com",
            },
        ],
    },
];

export const secondaryMenuItems = [
    {
        label: "Privacy Policy",
        href: "/privacy-policy",
    },
    {
        label: "Terms of Service",
        href: "/terms-of-service",
    },
    {
        label: "Refund Policy",
        href: "/refund-policy",
    },
    {
        label: "Cookie Policy",
        href: "/cookie-policy",
    },
    {
        label: "License",
        href: "/LICENSE",
    },
];

export const footerDescription = `OpenPanel - web hosting panel.`;

export const socialLinks = [
    {
        icon: FooterGithubIcon,
        href: "https://github.com/stefanpejcic/openpanel",
    },
    {
        icon: FooterDiscordIcon,
        href: "https://discord.com/invite/7bNY8fANqF",
    },
    {
        icon: FooterRedditIcon,
        href: "https://www.reddit.com/r/openpanelco/",
    },
    {
        icon: FooterTwitterIcon,
        href: "https://x.com/openpanel",
    },
    {
        icon: FooterLinkedinIcon,
        href: "https://www.linkedin.com/company/openpanel/",
    },
];
