import React, { useState } from 'react';
import { CloudSun, ArrowLeftRight, Languages, X, Send, Loader2 } from 'lucide-react';
import { api } from '../api';
import type { Lang, QuotaStatus } from '../types';
import type { AccentTheme } from '../theme';

type ToolTab = 'weather' | 'currency' | 'translate';

interface QuickToolsPanelProps {
  open: boolean;
  lang: Lang;
  accent: AccentTheme;
  onClose: () => void;
  onSendToChat: (text: string) => void;
  onQuotaUpdate?: (q: QuotaStatus) => void;
}

const CURRENCIES = ['USD', 'BDT', 'EUR', 'GBP', 'SAR', 'AED', 'INR', 'MYR', 'SGD', 'CAD'];

export function QuickToolsPanel({
  open,
  lang,
  accent,
  onClose,
  onSendToChat,
  onQuotaUpdate,
}: QuickToolsPanelProps) {
  const [tab, setTab] = useState<ToolTab>('weather');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Weather
  const [city, setCity] = useState('Dhaka');
  const [weather, setWeather] = useState<{
    city: string;
    country: string;
    temperatureC: number | null;
    humidity: number | null;
    windKmh: number | null;
  } | null>(null);

  // Currency
  const [fromCur, setFromCur] = useState('USD');
  const [toCur, setToCur] = useState('BDT');
  const [amount, setAmount] = useState('100');
  const [fx, setFx] = useState<{
    from: string;
    to: string;
    amount: number;
    rate: number;
    converted: number;
  } | null>(null);

  // Translate
  const [srcText, setSrcText] = useState('');
  const [targetLang, setTargetLang] = useState<'bn' | 'en'>('bn');
  const [translated, setTranslated] = useState<string | null>(null);

  if (!open) return null;

  const runWeather = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!city.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.toolWeather(city.trim());
      setWeather(res.weather);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch weather.');
    } finally {
      setLoading(false);
    }
  };

  const runCurrency = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num < 0) {
      setError(lang === 'bn' ? 'সঠিক সংখ্যা লিখুন।' : 'Enter a valid amount.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.toolCurrency(fromCur, toCur, num);
      setFx(res.conversion);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch rate.');
    } finally {
      setLoading(false);
    }
  };

  const runTranslate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!srcText.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.toolTranslate(srcText.trim(), targetLang);
      setTranslated(res.translation.translatedText);
      if (res.quota && onQuotaUpdate) onQuotaUpdate(res.quota);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mb-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#151b19] p-3.5 shadow-sm">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-neutral-100 dark:bg-neutral-800/80 text-xs">
          <button
            type="button"
            onClick={() => { setTab('weather'); setError(null); }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-medium cursor-pointer transition whitespace-nowrap ${
              tab === 'weather'
                ? 'bg-white dark:bg-[#1b2421] text-neutral-900 dark:text-neutral-100 shadow-sm'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
          >
            <CloudSun size={13} />
            <span>{lang === 'bn' ? 'আবহাওয়া' : 'Weather'}</span>
          </button>
          <button
            type="button"
            onClick={() => { setTab('currency'); setError(null); }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-medium cursor-pointer transition whitespace-nowrap ${
              tab === 'currency'
                ? 'bg-white dark:bg-[#1b2421] text-neutral-900 dark:text-neutral-100 shadow-sm'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
          >
            <ArrowLeftRight size={13} />
            <span>{lang === 'bn' ? 'মুদ্রা' : 'Currency'}</span>
          </button>
          <button
            type="button"
            onClick={() => { setTab('translate'); setError(null); }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-medium cursor-pointer transition whitespace-nowrap ${
              tab === 'translate'
                ? 'bg-white dark:bg-[#1b2421] text-neutral-900 dark:text-neutral-100 shadow-sm'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
          >
            <Languages size={13} />
            <span>{lang === 'bn' ? 'অনুবাদ' : 'Translate'}</span>
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          aria-label="Close quick tools"
        >
          <X size={15} />
        </button>
      </div>

      {tab === 'weather' && (
        <form onSubmit={runWeather} className="pt-3 space-y-2.5">
          <div className="flex gap-2">
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder={lang === 'bn' ? 'শহরের নাম (যেমন Dhaka)' : 'City name (e.g. Dhaka)'}
              className="flex-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#101513] px-3 py-2 text-xs outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={loading}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap ${accent.solid}`}
            >
              {loading ? <Loader2 size={13} className="animate-spin" /> : lang === 'bn' ? 'দেখুন' : 'Check'}
            </button>
          </div>
          {weather && (
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-neutral-100 dark:border-neutral-800 text-xs">
              <div className="space-y-0.5">
                <p className="font-semibold text-neutral-900 dark:text-neutral-100">
                  {weather.city}{weather.country ? `, ${weather.country}` : ''}
                </p>
                <p className="font-data text-neutral-600 dark:text-neutral-400">
                  {weather.temperatureC}°C · {lang === 'bn' ? 'আর্দ্রতা' : 'Humidity'} {weather.humidity}% · {weather.windKmh} km/h
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onSendToChat(
                    lang === 'bn'
                      ? `${weather.city}-এর বর্তমান তাপমাত্রা ${weather.temperatureC}°C (আর্দ্রতা ${weather.humidity}%)। আজকের জন্য সংক্ষিপ্ত পরামর্শ দাও।`
                      : `Current weather in ${weather.city} is ${weather.temperatureC}°C (humidity ${weather.humidity}%). Give quick advice for today.`
                  )
                }
                className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:underline cursor-pointer whitespace-nowrap"
              >
                <Send size={11} />
                <span>{lang === 'bn' ? 'চ্যাটে পাঠান' : 'Ask AI'}</span>
              </button>
            </div>
          )}
        </form>
      )}

      {tab === 'currency' && (
        <form onSubmit={runCurrency} className="pt-3 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="number"
              min="0"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#101513] px-3 py-2 text-xs font-data outline-none"
            />
            <select
              value={fromCur}
              onChange={(e) => setFromCur(e.target.value)}
              className="rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#101513] px-2.5 py-2 text-xs font-data outline-none"
            >
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select
              value={toCur}
              onChange={(e) => setToCur(e.target.value)}
              className="rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#101513] px-2.5 py-2 text-xs font-data outline-none"
            >
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <button
              type="submit"
              disabled={loading}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap ${accent.solid}`}
            >
              {loading ? <Loader2 size={13} className="animate-spin mx-auto" /> : lang === 'bn' ? 'হিসাব করুন' : 'Convert'}
            </button>
          </div>
          {fx && (
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-neutral-100 dark:border-neutral-800 text-xs">
              <p className="font-data text-neutral-800 dark:text-neutral-100">
                {fx.amount} {fx.from} = <strong>{fx.converted} {fx.to}</strong> · 1 {fx.from} = {fx.rate} {fx.to}
              </p>
              <button
                type="button"
                onClick={() =>
                  onSendToChat(
                    `${fx.amount} ${fx.from} = ${fx.converted} ${fx.to} (rate ${fx.rate}). ${
                      lang === 'bn' ? 'বাংলাদেশের ই-কমার্স বা ফ্রিল্যান্স আয়ের ক্ষেত্রে এর প্রভাব সংক্ষেপে বলো।' : 'Briefly summarize practical notes for freelancers/businesses.'
                    }`
                  )
                }
                className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:underline cursor-pointer whitespace-nowrap"
              >
                <Send size={11} />
                <span>{lang === 'bn' ? 'চ্যাটে পাঠান' : 'Ask AI'}</span>
              </button>
            </div>
          )}
        </form>
      )}

      {tab === 'translate' && (
        <form onSubmit={runTranslate} className="pt-3 space-y-2.5">
          <textarea
            rows={2}
            value={srcText}
            onChange={(e) => setSrcText(e.target.value)}
            placeholder={lang === 'bn' ? 'যেকোনো বাংলা বা ইংরেজি লেখা দিন...' : 'Paste Bangla or English text...'}
            className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#101513] px-3 py-2 text-xs outline-none resize-none"
          />
          <div className="flex items-center justify-between gap-2">
            <select
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value as 'bn' | 'en')}
              className="rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#101513] px-2.5 py-1.5 text-xs outline-none"
            >
              <option value="bn">{lang === 'bn' ? 'বাংলায় অনুবাদ' : 'To Bangla'}</option>
              <option value="en">{lang === 'bn' ? 'ইংরেজিতে অনুবাদ' : 'To English'}</option>
            </select>
            <button
              type="submit"
              disabled={loading || !srcText.trim()}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-60 whitespace-nowrap ${accent.solid}`}
            >
              {loading ? <Loader2 size={13} className="animate-spin" /> : lang === 'bn' ? 'অনুবাদ করুন' : 'Translate'}
            </button>
          </div>
          {translated && (
            <div className="rounded-lg bg-neutral-50 dark:bg-[#101513] border border-neutral-200 dark:border-neutral-800 p-2.5 text-xs text-neutral-800 dark:text-neutral-200 leading-relaxed whitespace-pre-wrap">
              {translated}
            </div>
          )}
        </form>
      )}

      {error && (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}
