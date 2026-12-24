import React from 'react';
import { X, ShieldCheck } from 'lucide-react';
import type { Lang } from '../types';

interface PrivacyModalProps {
  open: boolean;
  lang: Lang;
  onClose: () => void;
}

export function PrivacyModal({ open, lang, onClose }: PrivacyModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 shadow-xl p-6 space-y-4 max-h-[85vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-base font-semibold">
              {lang === 'bn' ? 'প্রাইভেসি, শর্ত ও নিরাপত্তা (১৮+)' : 'Privacy, Terms & Safety (18+)'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            aria-label="Close"
          >
            <X size={17} />
          </button>
        </div>

        <div className="space-y-3 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
          {lang === 'bn' ? (
            <>
              <p>
                <strong>Tariq AI</strong> আপনার দৈনন্দিন লেখালেখি, ব্যবসা, পড়াশোনা ও কোডের কাজে সহায়তার জন্য তৈরি। এই সেবাটি <strong>১৮ বছর বা তার বেশি বয়সীদের</strong> জন্য প্রযোজ্য।
              </p>
              <p>
                <strong>AI প্রোভাইডার ডিসক্লোজার:</strong> এই চ্যাটবট Google Gemini ও কনফিগারকৃত OpenAI-compatible AI মডেল ব্যবহার করে। আমরা এই কোম্পানিগুলোর সাথে সরাসরি যুক্ত নই।
              </p>
              <p>
                <strong>আপনার তথ্য ও গোপনীয়তা:</strong>
              </p>
              <ul className="list-disc pl-5 space-y-1 text-xs text-neutral-600 dark:text-neutral-400">
                <li>কোনো API key ব্রাউজারে রাখা হয় না; সব কী ব্যাকএন্ডে এনক্রিপ্ট করে সংরক্ষিত থাকে।</li>
                <li>চ্যাট, নলেজ বেস, লুকআউটস ও মেমরি শুধু আপনার অ্যাকাউন্টেই সীমাবদ্ধ — অন্য কেউ তা দেখতে পারে না।</li>
                <li>চ্যাটে কখনো পাসওয়ার্ড, কার্ড নম্বর বা এনআইডি নম্বর লিখবেন না।</li>
                <li>সার্ভারের লগে আপনার প্রশ্নের মূল লেখা সংরক্ষণ করা হয় না।</li>
                <li>আপনি যেকোনো সময় অ্যাকাউন্ট সেটিংস থেকে সব চ্যাট ডাউনলোড বা সম্পূর্ণ অ্যাকাউন্ট মুছে ফেলতে পারবেন।</li>
              </ul>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 pt-1">
                চিকিৎসা, আইন বা আর্থিক বিষয়ে চূড়ান্ত সিদ্ধান্তের আগে অবশ্যই বিশেষজ্ঞের পরামর্শ নিন। ক্ষতিকর উত্তর দেখলে প্রতিটি উত্তরের নিচে "রিপোর্ট" বাটনে জানান।
              </p>
            </>
          ) : (
            <>
              <p>
                <strong>Tariq AI</strong> helps with everyday writing, business, learning, and coding. This service is intended for users aged <strong>18 and older</strong>.
              </p>
              <p>
                <strong>Provider Disclosure:</strong> Tariq AI routes requests through Google Gemini and/or owner-configured OpenAI-compatible AI gateways. Tariq AI is independent and not affiliated with those model providers.
              </p>
              <ul className="list-disc pl-5 space-y-1 text-xs text-neutral-600 dark:text-neutral-400">
                <li>API keys stay exclusively on the backend and are encrypted at rest.</li>
                <li>Chats, memory, knowledge docs, ideas, and lookouts are strictly isolated to your account.</li>
                <li>Never enter passwords, payment card numbers, or national ID numbers in chat.</li>
                <li>Message content is never written to server logs.</li>
                <li>You can export all chats or permanently delete your account anytime from Account settings.</li>
              </ul>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 pt-1">
                For medical, legal, or financial decisions, consult a qualified professional. Use the Report button under any reply to flag harmful or inaccurate output.
              </p>
            </>
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-neutral-200 dark:border-neutral-800">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 cursor-pointer"
          >
            {lang === 'bn' ? 'বুঝেছি' : 'Got it'}
          </button>
        </div>
      </div>
    </div>
  );
}
