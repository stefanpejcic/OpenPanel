// Webmail section of /features/email/: the two webmail clients side by side, Golub (the default) and Roundcube,
// each drawn with its own colors in both themes and open on the same mailbox.
// Facts follow docs/admin/emails/settings.md#webmail.
import React from "react";
import clsx from "clsx";

import { I, Ico } from "./ui";

const USER = "anna@shop.com";
const FOLDERS = ["Inbox", "Drafts", "Sent", "Junk", "Trash"];
const FOLDER_ICONS = [I.mail, I.copy, I.right, I.shield, I.archive];
const MAILS = [
    { from: "Maya Chen", subject: "Photos for the new shop page", time: "09:42", unread: true },
    { from: "Northwind Travel", subject: "Your trip to Lisbon", time: "08:15", unread: true },
    { from: "Sam Okafor", subject: "Design review moved to 3pm", time: "Thu" },
    { from: "Parcelwise", subject: "Your package is on the way", time: "Thu" },
    { from: "Lena Fischer", subject: "Invoice for December", time: "Wed" },
    { from: "Jordan Blake", subject: "Re: Weekend hiking trip", time: "Tue" },
];
const BODY = ["Hi Anna,", "The photos for the new shop page are ready. I kept the originals in case you want to crop them differently.", "Tell me which ones you like and I'll send the full size.", "Maya"];

const frame = "flex h-[400px] overflow-hidden rounded-[14px] border border-solid text-[11.5px] leading-[16px] select-none";
// the message is the first thing to go when the window gets narrow
const message = "hidden landing-sm:flex landing-md:hidden landing-lg:flex flex-1 min-w-0 flex-col";
const list = "flex-1 landing-sm:flex-none landing-md:flex-1 landing-lg:flex-none landing-sm:w-[190px] landing-md:w-auto landing-lg:w-[178px] min-w-0";

const Roundcube = () => (
    <div className={clsx(frame, "border-[#cfd6da] bg-white text-[#2c363a]")}>
        <div className="w-10 shrink-0 flex flex-col items-center gap-1 bg-[#2f3a3f] py-2 text-[#c5d1d6]">
            {["logo", I.mail, I.users, I.gear].map((d, i) =>
                i === 0 ? (
                    <img key={d} src="/img/logos/roundcube.png" alt="" width={22} height={22} className="mb-2" />
                ) : (
                    <span key={d} className={clsx("flex h-9 w-full items-center justify-center", i === 1 && "bg-[#4d6066] text-white")}>
                        <Ico d={d} size={16} />
                    </span>
                ),
            )}
        </div>
        <div className="hidden landing-sm:block w-[108px] shrink-0 border-0 border-r border-solid border-[#dde3e6] bg-[#f4f6f7]">
            <div className="h-10 flex items-center px-2.5 border-0 border-b border-solid border-[#dde3e6] font-semibold">
                <span className="truncate text-[10.5px] tracking-[-0.01em]">{USER}</span>
            </div>
            {FOLDERS.map((f, i) => (
                <div key={f} className={clsx("flex items-center gap-2 px-2.5 h-8", i === 0 && "bg-[#dcf1fb] font-semibold text-[#00699e]")}>
                    <Ico d={FOLDER_ICONS[i]} size={13} />
                    {f}
                    {i === 0 && <span className="ml-auto rounded-full bg-[#37beff] px-1.5 text-[10px] leading-[15px] text-[#06283a]">2</span>}
                </div>
            ))}
        </div>
        <div className={clsx(list, "border-0 border-r border-solid border-[#dde3e6]")}>
            <div className="h-10 flex items-center gap-3 px-2.5 border-0 border-b border-solid border-[#dde3e6] text-[#5c6b72]">
                <span>Select</span>
                <span>Threads</span>
                <span>Options</span>
            </div>
            {MAILS.map((m, i) => (
                <div key={m.from} className={clsx("border-0 border-b border-solid border-[#e6ebed] px-2.5 py-2", i === 0 && "bg-[#dcf1fb]", m.unread && "font-semibold")}>
                    <div className="flex justify-between gap-2 text-[10.5px] font-normal text-[#5c6b72]">
                        <span className="truncate">{m.from}</span>
                        <span>{m.time}</span>
                    </div>
                    <div className="truncate">{m.subject}</div>
                </div>
            ))}
        </div>
        <div className={message}>
            <div className="h-10 flex items-center gap-3 px-3 border-0 border-b border-solid border-[#dde3e6] text-[#5c6b72]">
                <span>Reply</span>
                <span>Forward</span>
                <span>Delete</span>
            </div>
            <div className="px-3 py-3">
                <div className="text-[14px] leading-[19px] font-semibold">{MAILS[0].subject}</div>
                <div className="mt-2 flex items-center gap-2 border-0 border-b border-solid border-[#dde3e6] pb-3">
                    <span className="h-7 w-7 shrink-0 rounded-full bg-[#dde3e6] flex items-center justify-center text-[#5c6b72]">
                        <Ico d={I.users} size={14} />
                    </span>
                    <span className="text-[10.5px] leading-[15px] text-[#5c6b72]">
                        From <span className="text-[#00699e]">{MAILS[0].from}</span>
                        <br />
                        Today {MAILS[0].time}
                    </span>
                </div>
                {BODY.map((t) => (
                    <p key={t} className="mt-2.5 mb-0">
                        {t}
                    </p>
                ))}
            </div>
        </div>
    </div>
);

const Golub = () => (
    <div className={clsx(frame, "border-[#262626] bg-[#0b0b0b] p-1.5 text-[#111]")}>
        <div className="hidden landing-sm:flex w-[128px] shrink-0 flex-col gap-0.5 pr-1.5 text-[#dedede]">
            <div className="h-8 flex items-center gap-1.5 px-1 font-semibold text-white">
                <span className="h-5 w-5 shrink-0 rounded-full bg-white text-[10px] text-[#0b0b0b] flex items-center justify-center">A</span>
                <span className="truncate text-[10.5px] tracking-[-0.01em]">{USER}</span>
            </div>
            <div className="mb-2 h-7 rounded-[7px] bg-[#fafafa] font-semibold text-[#0d0d0d] flex items-center justify-center">Compose</div>
            {FOLDERS.map((f, i) => (
                <div key={f} className={clsx("flex items-center gap-2 rounded-[7px] px-2 h-7", i === 0 && "bg-[#262626] font-semibold text-white")}>
                    <Ico d={FOLDER_ICONS[i]} size={13} />
                    {f}
                    {i === 0 && <span className="ml-auto rounded-full bg-white px-1.5 text-[10px] leading-[15px] text-[#0b0b0b]">2</span>}
                </div>
            ))}
        </div>
        <div className="flex min-w-0 flex-1 overflow-hidden rounded-[10px] bg-[#f7f7f5]">
            <div className={clsx(list, "border-0 border-r border-solid border-[#e5e5e1] px-1")}>
                <div className="flex items-baseline justify-between px-2 pt-2.5 pb-2">
                    <span className="text-[17px] leading-[22px] font-semibold tracking-[-0.03em]">Inbox</span>
                    <span className="text-[10.5px] text-[#6b6b68]">1–6 of 6</span>
                </div>
                {MAILS.map((m, i) => (
                    <div key={m.from} className={clsx("relative rounded-[7px] py-[7px] pl-4 pr-2", i === 0 && "bg-[#e6e6e2]", m.unread && "font-semibold")}>
                        {m.unread && <span className="absolute left-1.5 top-3 h-1.5 w-1.5 rounded-full bg-[#0e9f6e]" />}
                        <div className="flex justify-between gap-2">
                            <span className="truncate">{m.from}</span>
                            <span className="text-[10.5px]">{m.time}</span>
                        </div>
                        <div className="truncate text-[#55554f]">{m.subject}</div>
                    </div>
                ))}
            </div>
            <div className={message}>
                <div className="flex gap-1.5 px-3 pt-2.5">
                    {["Reply", "Forward", "Delete"].map((t) => (
                        <span key={t} className="rounded-[6px] border border-solid border-[#dcdcd7] bg-white px-2 py-0.5 text-[10.5px]">
                            {t}
                        </span>
                    ))}
                </div>
                <div className="px-3 pt-3 text-[15px] leading-[19px] font-semibold tracking-[-0.02em]">{MAILS[0].subject}</div>
                <div className="flex items-center gap-2 px-3 py-2.5">
                    <span className="h-7 w-7 shrink-0 rounded-full bg-[#111] text-white flex items-center justify-center font-semibold">M</span>
                    <span className="text-[10.5px] leading-[15px] text-[#6b6b68]">
                        From <span className="text-[#111]">{MAILS[0].from}</span>
                        <br />
                        Today {MAILS[0].time}
                    </span>
                </div>
                <div className="mx-1.5 mb-1.5 flex-1 rounded-[8px] border border-solid border-[#e5e5e1] bg-white px-3 pb-3">
                    {BODY.map((t) => (
                        <p key={t} className="mt-2.5 mb-0">
                            {t}
                        </p>
                    ))}
                </div>
            </div>
        </div>
    </div>
);

const CLIENTS = [
    { name: "Golub", logo: "/img/logos/golub.svg", note: "The default, with your brand", Window: Golub },
    { name: "Roundcube", logo: "/img/logos/roundcube.png", note: "The well-known alternative", Window: Roundcube },
];

export const WebmailClients = () => (
    <div className="grid gap-x-6 gap-y-10 landing-md:grid-cols-2">
        {CLIENTS.map(({ name, logo, note, Window }) => (
            <figure key={name} className="m-0 min-w-0">
                <figcaption className="mb-4 flex items-center gap-3">
                    <img src={logo} alt="" width={32} height={32} />
                    <span className="text-[18px] leading-[24px] font-medium tracking-[-0.02em] text-[color:var(--np-ededed)]">{name}</span>
                    <span className="ml-auto text-[13px] text-[color:var(--np-8a8a8a)]">{note}</span>
                </figcaption>
                <div aria-hidden="true">
                    <Window />
                </div>
            </figure>
        ))}
    </div>
);
