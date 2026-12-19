'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Mail, ArrowLeft, Check, Loader2 } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMsg('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Could not process request.');
      } else {
        setSubmitted(true);
      }
    } catch {
      setErrorMsg('Network error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100dvh-112px)] sm:min-h-screen bg-[#FAF8F5] flex flex-col justify-center items-center px-4 py-6 pb-20 sm:pb-8">
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.03] z-0"
        style={{ backgroundImage: 'radial-gradient(#000 1px, transparent 1px)', backgroundSize: '18px 18px' }}
      />

      <div className="w-full max-w-sm border-[3px] border-black bg-white shadow-[8px_8px_0_0_#111111] relative z-10">
        <div className="bg-black px-6 py-4 border-b-[3px] border-black flex items-center justify-between">
          <Image src="/ATTIZ.png" alt="ATTIZ" width={76} height={30} className="h-7 w-auto object-contain" />
          <span className="attiz-mono text-[9px] font-bold text-black bg-[#FFCB05] px-2.5 py-1 tracking-[0.2em] uppercase">
            Reset Password
          </span>
        </div>

        <div className="p-6">
          {submitted ? (
            <div className="space-y-4 text-center">
              <div className="w-11 h-11 border-2 border-black bg-[#FFCB05] flex items-center justify-center mx-auto">
                <Check className="w-5 h-5 text-black stroke-[2.5]" />
              </div>
              <div className="space-y-1.5">
                <h1 className="attiz-display text-lg uppercase text-black">Check Your Inbox</h1>
                <p className="attiz-body text-xs text-black/70 leading-relaxed">
                  If an account exists for <span className="font-semibold text-black">{email.trim()}</span>, we&apos;ve sent a password reset link. It expires in 1 hour.
                </p>
              </div>
              <Link
                href="/login"
                className="w-full py-2.5 border-[3px] border-black attiz-display text-[11px] tracking-[0.15em] uppercase bg-black text-[#FFCB05] hover:bg-white hover:text-black transition-all flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1">
                <h1 className="attiz-display text-lg uppercase text-black">Forgot Password?</h1>
                <p className="attiz-body text-xs text-black/65">
                  Enter your account email and we&apos;ll send you a reset link.
                </p>
              </div>

              {errorMsg && (
                <div className="p-2.5 bg-white text-[#E63B2E] border-2 border-[#E63B2E] text-[10px] font-bold tracking-wide text-center uppercase">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-1">
                <label className="attiz-mono text-[8px] font-bold tracking-widest text-black/50 uppercase block">
                  Email Address
                </label>
                <div className="relative flex items-center border-2 border-black bg-white focus-within:shadow-[3px_3px_0_0_#E63B2E] transition-all">
                  <Mail className="w-3.5 h-3.5 text-black/85 absolute left-3" />
                  <input
                    type="email"
                    required
                    placeholder="YOUR@EMAIL.COM"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-xs bg-transparent border-none outline-none attiz-body text-black placeholder-black/30 font-bold tracking-wide"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 border-[3px] border-black attiz-display text-[11px] tracking-[0.15em] uppercase bg-black text-[#FFCB05] shadow-[4px_4px_0_0_#E63B2E] hover:bg-white hover:text-black hover:shadow-[2px_2px_0_0_#111111] transition-all cursor-pointer disabled:opacity-70 flex items-center justify-center gap-2"
              >
                {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{isLoading ? 'Sending Link...' : 'Send Reset Link'}</span>
              </button>

              <Link
                href="/login"
                className="w-full text-center flex items-center justify-center gap-1.5 pt-3 border-t border-black/10 text-black hover:text-[#E63B2E] transition-colors uppercase attiz-mono text-[9px] font-bold tracking-[0.15em]"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Back to Sign In</span>
              </Link>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
