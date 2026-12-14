export const PAYMENT_NOTE =
  "When paid plans begin, card payments will be handled by Polar (Polar Software, Inc.). LancerMents never stores raw card numbers.";

export const FOUNDER_NOTE = {
  heading: "From the founder",
  paragraphs: [
    "Most software packages are built with big agencies and corporations in mind and contain many functions; one-person jobs and small teams barely use any. All I needed was a straightforward system to manage my work, store customer information and issue bills, without having to toggle between 7 separate web pages that I needed to know the password of each one.",
    "I am developing this all by myself at present. All services remain free while I develop and refine them. Feel free to email me if you come across any issues and/or wish to request additional functionality. I'll check them out, and get that done.",
  ],
  signature: "- Yomunseol",
};

export type PolicySection = {
  id: string;
  title: string;
  updated: string;
  paragraphs: string[];
  bullets?: string[];
};

export const POLICY_SECTIONS: PolicySection[] = [
  {
    id: "security",
    title: "Security & Data Protection",
    updated: "Last Updated: November 2026",
    paragraphs: [
      "Your account, workspace, task, client, deal, invoice, and organizer records are sent over HTTPS/TLS and stored in Supabase.",
      "Access is scoped to your authenticated account and active workspace. Session records show device, browser, operating system, approximate location, IP address, and last activity so you can revoke access you do not recognize.",
    ],
    bullets: [
      "During the free beta there are no card payments. When paid plans begin, card payments will be processed by Polar (Polar Software, Inc.). LancerMents never receives or stores raw card numbers.",
      "You can request an export or deletion of your data at any time by emailing support@lancerments.online. We aim to reply within five business days.",
    ],
  },
  {
    id: "privacy",
    title: "Privacy Policy",
    updated: "Last Updated: November 2026",
    paragraphs: [
      "We collect the email and password credentials you sign up with, your profile details such as display name, business type, plan, and language, and the workspace data you create: tasks, notes, clients, deals, invoices, and organizer items.",
      "We also store session metadata, including device, browser, operating system, approximate location, IP address, and last activity, to support two-factor authentication and session revocation.",
      "We do not sell your data, and we do not use client data for advertising.",
    ],
    bullets: [
      "Data inquiries, exports, and deletion requests: support@lancerments.online.",
    ],
  },
  {
    id: "terms",
    title: "Terms of Use",
    updated: "Last Updated: November 2026",
    paragraphs: [
      "LancerMents is free to use during the public beta. No payment method is required, and no charges are made during this period.",
      "Before any paid billing begins, we will give clear notice and show the price and billing period inside the product. Nothing will be charged automatically without your agreement.",
      "Use the service lawfully. Do not attempt to access another user's workspace, disrupt the service, or upload malicious code.",
      "The beta is provided as-is while features are still changing. You can stop using it at any time and request deletion of your data.",
    ],
  },
];
