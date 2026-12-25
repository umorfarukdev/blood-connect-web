"use client";

import { useState, type FormEvent } from "react";

function PhoneIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.15 12.81 19.79 19.79 0 0 1 1.08 4.16 2 2 0 0 1 3.06 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L7.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}
function MailIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  );
}
function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export default function HomeContactSection() {
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactError, setContactError] = useState("");
  const [contactSent, setContactSent] = useState(false);

  function handleContactSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setContactError("");
    setContactSent(false);
    const name = contactName.trim();
    const email = contactEmail.trim();
    const message = contactMessage.trim();
    if (!name || !email || !message) {
      setContactError("Please fill in your name, email, and message.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setContactError("Please enter a valid email address.");
      return;
    }
    const subject = encodeURIComponent(`BloodConnect contact from ${name}`);
    const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${message}`);
    window.location.href = `mailto:support@bloodconnect.com?subject=${subject}&body=${body}`;
    setContactSent(true);
    setContactName("");
    setContactEmail("");
    setContactMessage("");
  }

  return (
    <section id="contact" className="bg-zinc-50 py-16 sm:py-20" aria-labelledby="contact-heading">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-red-600">Contact us</p>
          <h2 id="contact-heading" className="mt-2 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">We&apos;re here to help</h2>
          <p className="mt-4 max-w-lg text-base leading-7 text-zinc-600">Have a question, need support, or want to help the BloodConnect mission? Reach out and we&apos;ll get back to you as soon as we can.</p>
          <div className="mt-8 space-y-5">
            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600"><PhoneIcon /></span>
              <div>
                <p className="text-sm font-medium text-zinc-500">Phone</p>
                <a href="tel:+8801700000000" className="text-base font-semibold text-zinc-900 hover:text-red-600">+880 1700-000000</a>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600"><MailIcon /></span>
              <div>
                <p className="text-sm font-medium text-zinc-500">Email</p>
                <a href="mailto:support@bloodconnect.com" className="text-base font-semibold text-zinc-900 hover:text-red-600">support@bloodconnect.com</a>
              </div>
            </div>
            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600"><ShieldIcon /></span>
              <div>
                <p className="text-sm font-medium text-zinc-500">Our promise</p>
                <p className="text-base font-semibold text-zinc-900">Safe, community-first connections</p>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
          <h3 className="text-lg font-semibold text-zinc-900">Send a message</h3>
          <p className="mt-1 text-sm text-zinc-500">Fill out the form and we&apos;ll open your email app with the message ready to send.</p>
          <form onSubmit={handleContactSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="contactName" className="block text-sm font-medium text-zinc-700">Your name</label>
              <input id="contactName" name="name" type="text" autoComplete="name" value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder="Enter your name" className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-red-500 focus:ring-2 focus:ring-red-200" />
            </div>
            <div>
              <label htmlFor="contactEmail" className="block text-sm font-medium text-zinc-700">Email address</label>
              <input id="contactEmail" name="email" type="email" autoComplete="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="you@example.com" className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-red-500 focus:ring-2 focus:ring-red-200" />
            </div>
            <div>
              <label htmlFor="contactMessage" className="block text-sm font-medium text-zinc-700">Message</label>
              <textarea id="contactMessage" name="message" rows={5} value={contactMessage} onChange={(e) => setContactMessage(e.target.value)} placeholder="How can we help?" className="mt-1 w-full resize-y rounded-lg border border-zinc-300 px-3 py-2.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-red-500 focus:ring-2 focus:ring-red-200" />
            </div>
            {contactError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{contactError}</p>}
            {contactSent && <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">Your email app should open with the message. If it didn&apos;t, you can email us directly at support@bloodconnect.com.</p>}
            <button type="submit" className="inline-flex w-full items-center justify-center rounded-lg bg-red-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 sm:w-auto">Send Message</button>
          </form>
        </div>
      </div>
    </section>
  );
}
