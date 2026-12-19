'use client';

import React, { useState, Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { Lock, Eye, EyeOff, Check, Loader2, ArrowLeft } from 'lucide-react';

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMsg('');

    if (!token) {
      setErrorMsg('Missing reset token. Please request a new password reset link.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Failed to reset password.');
        setIsLoading(false);
      } else {
        setSuccess(true);
        setTimeout(() => {
          router.replace('/login');
        }, 1500);
      }
    } catch {
      setErrorMsg('Network error. Please try again.');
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
            New Password
          </span>
        </div>

        <div className="p-6">
          {success ? (
            <div className="space-y-4 text-center">
              <div className="w-11 h-11 border-2 border-black bg-[#FFCB05] flex items-center justify-center mx-auto">
                <Check className="w-5 h-5 text-black stroke-[2.5]" />
              </div>
              <div className="space-y-1.5">
                <h1 className="attiz-display text-lg uppercase text-black">Password Updated</h1>
                <p className="attiz-body text-xs text-black/70">
                  Your password has been reset. Redirecting to Sign In...
                </p>
              </div>
              <Link
                href="/login"
                className="w-full py-2.5 border-[3px] border-black attiz-display text-[11px] tracking-[0.15em] uppercase bg-black text-[#FFCB05] flex items-center justify-center"
              >
                Go to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1">
                <h1 className="attiz-display text-lg uppercase text-black">Set New Password</h1>
                <p className="attiz-body text-xs text-black/65">
                  Choose a strong password (minimum 6 characters).
                </p>
              </div>

              {errorMsg && (
                <div className="p-2.5 bg-white text-[#E63B2E] border-2 border-[#E63B2E] text-[10px] font-bold tracking-wide text-center uppercase">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-1">
                <label className="attiz-mono text-[8px] font-bold tracking-widest text-black/50 uppercase block">
                  New Password
                </label>
                <div className="relative flex items-center border-2 border-black bg-white focus-within:shadow-[3px_3px_0_0_#E63B2E] transition-all">
                  <Lock className="w-3.5 h-3.5 text-black/85 absolute left-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-9 py-2.5 text-xs bg-transparent border-none outline-none attiz-body text-black placeholder-black/30 font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 text-black/85 hover:text-black cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="attiz-mono text-[8px] font-bold tracking-widest text-black/50 uppercase block">
                  Confirm Password
                </label>
                <div className="relative flex items-center border-2 border-black bg-white focus-within:shadow-[3px_3px_0_0_#E63B2E] transition-all">
                  <Lock className="w-3.5 h-3.5 text-black/85 absolute left-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-xs bg-transparent border-none outline-none attiz-body text-black placeholder-black/30 font-bold"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 border-[3px] border-black attiz-display text-[11px] tracking-[0.15em] uppercase bg-black text-[#FFCB05] shadow-[4px_4px_0_0_#E63B2E] hover:bg-white hover:text-black hover:shadow-[2px_2px_0_0_#111111] transition-all cursor-pointer disabled:opacity-70 flex items-center justify-center gap-2"
              >
                {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{isLoading ? 'Updating...' : 'Reset Password'}</span>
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

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center attiz-mono text-xs uppercase tracking-widest">
          Loading...
        </div>
      }
    >
      <ResetPasswordInner />
    </Suspense>
  );
}
