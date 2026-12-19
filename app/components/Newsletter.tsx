'use client';

import React, { useState } from 'react';
import { ArrowRight, Check, Loader2 } from 'lucide-react';

export default function Newsletter() {
  const [email, setEmail] = useState('');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || isSubmitting) return;

    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        setErrorMsg(json?.error || 'Could not subscribe right now. Please try again.');
        return;
      }

      setIsSubscribed(true);
      setEmail('');
      setTimeout(() => setIsSubscribed(false), 6000);
    } catch {
      setErrorMsg('Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="pt-8 sm:pt-10 pb-6 bg-[#FAF8F5] border-t border-black/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center">
          <div className="lg:col-span-6 text-center lg:text-left">
            <span className="attiz-mono text-[10px] font-bold tracking-[0.25em] text-black/55 uppercase block mb-1.5">
              Private List
            </span>
            <h2 className="attiz-display text-2xl sm:text-3xl text-black uppercase tracking-wide leading-none mb-2">
              Early Access to Drops
            </h2>
            <p className="attiz-body text-xs text-black/65 max-w-md mx-auto lg:mx-0 leading-relaxed font-light">
              Quiet updates on new releases, seasonal restocks, and studio notes from Tiruppur.
            </p>
          </div>

          <div className="lg:col-span-6">
            <form onSubmit={handleSubmit} className="max-w-md mx-auto lg:ml-auto lg:mr-0 relative">
              {isSubscribed ? (
                <div className="bg-[#111111] text-[#FAF8F5] border border-[#111111] h-11 px-4 text-center attiz-mono text-[11px] font-bold tracking-[0.15em] uppercase flex items-center justify-center space-x-2">
                  <Check className="w-4 h-4" />
                  <span>You&apos;re on the list.</span>
                </div>
              ) : (
                <div className="relative flex items-center border border-black/25 bg-white focus-within:border-[#111111] transition-colors">
                  <input
                    type="email"
                    placeholder="Email address"
                    aria-label="Email address for newsletter"
                    required
                    disabled={isSubmitting}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    className="w-full px-4 h-11 text-xs text-black placeholder-black/40 bg-transparent border-none outline-none tracking-wide"
                  />
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    aria-label="Subscribe to newsletter"
                    className="px-5 bg-[#111111] hover:bg-black/85 disabled:opacity-60 text-[#FAF8F5] transition-colors duration-200 flex items-center justify-center cursor-pointer h-11 shrink-0"
                  >
                    {isSubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ArrowRight className="w-4 h-4" />
                    )}
                  </button>
                </div>
              )}
              {errorMsg && (
                <p className="mt-2 text-[11px] text-red-700 font-medium text-center lg:text-left">{errorMsg}</p>
              )}
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
