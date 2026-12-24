import React from 'react';
import { X, Scale } from 'lucide-react';
import type { Lang } from '../types';

interface LicenseModalProps {
  open: boolean;
  lang: Lang;
  onClose: () => void;
}

const REFERENCE_COMPLIANCE = [
  {
    name: 'LibreChat & NextChat',
    license: 'MIT',
    ruleBn: 'ফিচার আইডিয়া অনুসরণ করা হয়েছে; প্রয়োজনীয় ক্ষেত্রে MIT নোটিশসহ ব্যবহারযোগ্য।',
    ruleEn: 'Feature inspiration only; compatible with MIT license notice requirements.',
  },
  {
    name: 'Zola & Morphic',
    license: 'Apache 2.0',
    ruleBn: 'কম্পোজার সরলতা ও সোর্স কার্ডের ধারণা নিজস্ব কোডে লেখা হয়েছে।',
    ruleEn: 'Composer simplicity and citation-card UX independently implemented.',
  },
  {
    name: 'Scira',
    license: 'AGPL-3.0',
    ruleBn: 'কোনো AGPL-3.0 কোড কপি করা হয়নি — কেবল ক্লিন ডিজাইন ধারণা অনুসরণ করা হয়েছে।',
    ruleEn: 'Zero AGPL-3.0 source code copied — clean-room UX concept only.',
  },
  {
    name: 'LobeHub',
    license: 'Apache 2.0 + Commercial Terms',
    ruleBn: 'কোনো LobeHub সোর্স কোড ব্যবহৃত হয়নি — মেমরি ও মার্কেটপ্লেস আইডিয়া নিজস্বভাবে তৈরি।',
    ruleEn: 'Zero LobeHub source code used — memory/agent flows built independently.',
  },
  {
    name: 'TypingMind, T3 Chat & Sary-OS',
    license: 'Proprietary / Idea Only',
    ruleBn: 'কোনো লোগো, ব্র্যান্ড বা কোড কপি হয়নি — কেবল অটো রাউটিং ও তুলনার ধারণা নেওয়া হয়েছে।',
    ruleEn: 'No logos, branding, or code copied — routing & comparison concepts only.',
  },
];

export function LicenseModal({ open, lang, onClose }: LicenseModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 shadow-xl p-6 space-y-4 max-h-[85vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3">
          <div className="flex items-center gap-2">
            <Scale size={18} className="text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-base font-semibold">
              {lang === 'bn' ? 'লাইসেন্স ও কমপ্লায়েন্স নোট' : 'License & Compliance Notice'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            aria-label="Close"
          >
            <X size={17} />
          </button>
        </div>

        <p className="text-xs sm:text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
          {lang === 'bn'
            ? 'Tariq AI সম্পূর্ণ নিজস্ব কোডে তৈরি একটি স্বাধীন প্ল্যাটফর্ম। ওপেন-সোর্স রেফারেন্সগুলোর লাইসেন্স শর্ত সম্মান করে কোনো AGPL-3.0 বা বাণিজ্যিক-সীমাবদ্ধ কোড এখানে কপি করা হয়নি।'
            : 'Tariq AI is an independently built platform. All open-source reference licenses are respected — zero AGPL-3.0 or commercially restricted source code has been copied.'}
        </p>

        <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-50 dark:bg-neutral-900/60 border-b border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400">
              <tr>
                <th className="py-2.5 px-3 font-medium">{lang === 'bn' ? 'রেফারেন্স' : 'Reference'}</th>
                <th className="py-2.5 px-3 font-medium">{lang === 'bn' ? 'লাইসেন্স' : 'License'}</th>
                <th className="py-2.5 px-3 font-medium">{lang === 'bn' ? 'ব্যবহারের নীতি' : 'Compliance Policy'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {REFERENCE_COMPLIANCE.map((row) => (
                <tr key={row.name} className="align-top">
                  <td className="py-2.5 px-3 font-medium text-neutral-900 dark:text-neutral-100 whitespace-nowrap">
                    {row.name}
                  </td>
                  <td className="py-2.5 px-3 font-data text-neutral-600 dark:text-neutral-300 whitespace-nowrap">
                    {row.license}
                  </td>
                  <td className="py-2.5 px-3 text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {lang === 'bn' ? row.ruleBn : row.ruleEn}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-neutral-200 dark:border-neutral-800">
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            {lang === 'bn'
              ? 'এটি কেবল তথ্যগত নোট, আইনি পরামর্শ নয়।'
              : 'Informational compliance summary, not legal advice.'}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 cursor-pointer whitespace-nowrap"
          >
            {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
