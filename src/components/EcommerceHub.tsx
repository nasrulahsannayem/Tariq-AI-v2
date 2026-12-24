import React, { useEffect, useState } from 'react';
import {
  Copy,
  Check,
  Calculator,
  ShoppingBag,
  Megaphone,
  ClipboardList,
  MessageSquareText,
  CalendarDays,
  Store,
} from 'lucide-react';
import type { Lang, ShopProfile } from '../types';
import type { AccentTheme } from '../theme';
import { api, streamChat } from '../api';
import { MarkdownRenderer } from './MarkdownRenderer';

interface EcommerceHubProps {
  lang: Lang;
  accent: AccentTheme;
  isLoggedIn?: boolean;
  onRequireLogin: () => void;
  onQuotaChange: (used: number, remaining: number, limit: number, isGuest: boolean) => void;
}

type EcoTab = 'kit' | 'ads' | 'profit' | 'orders' | 'inbox' | 'calendar';

export function EcommerceHub({
  lang,
  accent,
  isLoggedIn = false,
  onRequireLogin,
  onQuotaChange,
}: EcommerceHubProps) {
  const [subTab, setSubTab] = useState<EcoTab>('kit');

  // Shop Profile (docs/12)
  const [shopProfile, setShopProfile] = useState<ShopProfile>({
    shopName: '',
    category: 'Fashion & Clothing',
    deliveryCharge: 'ঢাকার ভেতরে ৭০ টাকা, বাইরে ১৩০ টাকা',
    returnPolicy: 'পণ্য হাতে পেয়ে চেক করে নেওয়ার সুযোগ আছে, ৩ দিনের মধ্যে এক্সচেঞ্জ।',
    tone: 'friendly',
    updatedAt: '',
  });
  const [profileOpen, setProfileOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    if (!isLoggedIn) return;
    api
      .getShopProfile()
      .then((res) => {
        if (res.profile) setShopProfile(res.profile);
      })
      .catch(() => {});
  }, [isLoggedIn]);

  const handleSaveShopProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoggedIn) {
      onRequireLogin();
      return;
    }
    setSavingProfile(true);
    try {
      const res = await api.saveShopProfile({
        shopName: shopProfile.shopName,
        category: shopProfile.category,
        deliveryCharge: shopProfile.deliveryCharge,
        returnPolicy: shopProfile.returnPolicy,
        tone: shopProfile.tone,
      });
      setShopProfile(res.profile);
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2000);
    } finally {
      setSavingProfile(false);
    }
  };

  const shopContext = shopProfile.shopName
    ? `\nদোকানের তথ্য: নাম="${shopProfile.shopName}", ধরন="${shopProfile.category}", ডেলিভারি="${shopProfile.deliveryCharge}", রিটার্ন="${shopProfile.returnPolicy}", টোন="${shopProfile.tone}"।`
    : '';

  // Product Kit
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState('Fashion & Clothing');
  const [price, setPrice] = useState('');
  const [keyFeature, setKeyFeature] = useState('');
  const [result, setResult] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const runStreamTool = async (
    prompt: string,
    mode: 'fast' | 'deep',
    setOut: (s: string) => void,
    setBusy: (b: boolean) => void,
    setErr: (s: string | null) => void
  ) => {
    setBusy(true);
    setOut('');
    setErr(null);
    let output = '';
    await streamChat(
      { message: prompt, mode, history: [] },
      {
        onChunk: (chunk) => {
          output += chunk;
          setOut(output);
        },
        onDone: (info) => {
          setBusy(false);
          if (info.quota) {
            onQuotaChange(info.quota.used, info.quota.remaining, info.quota.limit, info.quota.isGuest);
          }
        },
        onError: (msg, code, q) => {
          setBusy(false);
          if (q) onQuotaChange(q.used, q.remaining, q.limit, q.isGuest);
          if (code === 'login_required') onRequireLogin();
          else setErr(msg);
        },
      }
    );
  };

  const handleGenerateKit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName.trim() || loading) return;
    const prompt =
      lang === 'bn'
        ? `একটি ই-কমার্স পণ্যের সম্পূর্ণ মার্কেটিং কিট তৈরি করো। কোনো ভুয়া রিভিউ, মিথ্যা "মাত্র ২টা বাকি" বা কাল্পনিক তথ্য দেবে না। মাপ/ওয়ারেন্টি না থাকলে জিজ্ঞেস করবে।\nপণ্যের নাম: ${productName.trim()}\nক্যাটাগরি: ${category}\nমূল্য: ${price.trim() || 'উল্লেখ নেই'}\nমূল বৈশিষ্ট্য: ${keyFeature.trim() || 'উল্লেখ নেই'}${shopContext}\n\nযা যা থাকবে:\n১. ৩টি আলাদা ক্যাপশন (সমস্যা, সুবিধা, অফার)\n২. পণ্যের নাম ও বিবরণ (ওয়েবসাইট ও শপের জন্য)\n৩. ১৫-৩০ সেকেন্ডের রিলস ভিডিও স্ক্রিপ্ট (দৃশ্য ধরে)\n৪. বিজ্ঞাপনের খসড়া লেআউট (কোথায় ছবি, কোথায় লেখা)\n৫. ইনবক্স ও কমেন্টের উত্তর (দাম, ডেলিভারি, রিটার্ন)\n৬. ৫টি সাধারণ প্রশ্ন ও উত্তর (FAQ)`
        : `Create an honest e-commerce product marketing kit using only the facts below (no fake reviews or invented scarcity).\nProduct: ${productName.trim()}\nCategory: ${category}\nPrice: ${price.trim() || 'Not specified'}\nVerified details: ${keyFeature.trim() || 'Not specified'}${shopContext}\n\nInclude:\n1. 3 distinct captions (Problem, Benefit, Offer)\n2. Product page title & description\n3. 15-30s Reels script (scene by scene)\n4. Ad banner layout outline\n5. Inbox & comment replies\n6. 5 concise FAQs`;
    await runStreamTool(prompt, 'fast', setResult, setLoading, setError);
  };

  // Ad Analyzer
  const [adPlatform, setAdPlatform] = useState<'Facebook' | 'Google' | 'TikTok'>('Facebook');
  const [adSpend, setAdSpend] = useState('5000');
  const [adImpressions, setAdImpressions] = useState('85000');
  const [adClicks, setAdClicks] = useState('1420');
  const [adOrders, setAdOrders] = useState('36');
  const [adRevenue, setAdRevenue] = useState('34200');
  const [adCopyText, setAdCopyText] = useState('');
  const [adAnalysis, setAdAnalysis] = useState('');
  const [adLoading, setAdLoading] = useState(false);
  const [adError, setAdError] = useState<string | null>(null);

  const spend = Math.max(0, Number(adSpend) || 0);
  const impr = Math.max(0, Number(adImpressions) || 0);
  const clicks = Math.max(0, Number(adClicks) || 0);
  const orders = Math.max(0, Number(adOrders) || 0);
  const revenue = Math.max(0, Number(adRevenue) || 0);

  const ctr = impr > 0 ? (clicks / impr) * 100 : 0;
  const cpc = clicks > 0 ? spend / clicks : 0;
  const cpm = impr > 0 ? (spend / impr) * 1000 : 0;
  const cpa = orders > 0 ? spend / orders : 0;
  const roas = spend > 0 ? revenue / spend : 0;

  const handleAnalyzeAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (adLoading) return;
    const prompt =
      lang === 'bn'
        ? `${adPlatform} অ্যাড ক্যাম্পেইন বিশ্লেষণ করো (সব হিসাব কোডে করা আছে, তাই অঙ্ক না বদলে ব্যাখ্যা দাও):\n- প্ল্যাটফর্ম: ${adPlatform}\n- খরচ: ${spend}৳, ইমপ্রেশন: ${impr}, ক্লিক: ${clicks}, অর্ডার: ${orders}, বিক্রি: ${revenue}৳\n- CTR: ${ctr.toFixed(2)}%, CPC: ${cpc.toFixed(2)}৳, CPM: ${cpm.toFixed(2)}৳, CPA: ${cpa.toFixed(2)}৳, ROAS: ${roas.toFixed(2)}x\n- বর্তমান কপি: ${adCopyText.trim() || 'দেওয়া হয়নি'}${shopContext}\n\n১. কোন মেট্রিক ভালো, কোথায় টাকা নষ্ট হচ্ছে\n২. CPA কমানো ও ROAS বাড়ানোর ৪টি পদক্ষেপ\n৩. ২টি উন্নত হুক ও অ্যাড কপি`
        : `Audit this ${adPlatform} ad campaign (numbers below are pre-calculated in code; interpret them without changing values):\n- Spend: ${spend}, Impressions: ${impr}, Clicks: ${clicks}, Orders: ${orders}, Revenue: ${revenue}\n- CTR: ${ctr.toFixed(2)}%, CPC: ${cpc.toFixed(2)}, CPM: ${cpm.toFixed(2)}, CPA: ${cpa.toFixed(2)}, ROAS: ${roas.toFixed(2)}x\n- Current ad copy: ${adCopyText.trim() || 'Not provided'}${shopContext}\n\nProvide strengths/bottlenecks, 4 optimization steps, and 2 stronger ad hooks.`;
    await runStreamTool(prompt, 'deep', setAdAnalysis, setAdLoading, setAdError);
  };

  // Exact COD Profit Calc (docs/12-ecommerce-hub.md formula)
  const [buyCost, setBuyCost] = useState('450');
  const [sellPrice, setSellPrice] = useState('990');
  const [packagingCost, setPackagingCost] = useState('20');
  const [returnLoss, setReturnLoss] = useState('130');
  const [deliveryRatePct, setDeliveryRatePct] = useState('80');
  const [adCostPerOrder, setAdCostPerOrder] = useState('200');

  const buy = Math.max(0, Number(buyCost) || 0);
  const sell = Math.max(0, Number(sellPrice) || 0);
  const pkg = Math.max(0, Number(packagingCost) || 0);
  const retLoss = Math.max(0, Number(returnLoss) || 0);
  const delRate = Math.min(100, Math.max(1, Number(deliveryRatePct) || 80)) / 100;
  const retRate = 1 - delRate;
  const ad = Math.max(0, Number(adCostPerOrder) || 0);

  const profitWhenDelivered = sell - buy - pkg;
  const maxAdCostPerOrder = delRate * profitWhenDelivered - retRate * retLoss;
  const expectedNetProfit = maxAdCostPerOrder - ad;
  const marginPct = sell > 0 ? (expectedNetProfit / sell) * 100 : 0;

  // Order Extractor (docs/12)
  const [rawOrders, setRawOrders] = useState('');
  const [ordersOut, setOrdersOut] = useState('');
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  const handleExtractOrders = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawOrders.trim() || ordersLoading) return;
    const prompt =
      lang === 'bn'
        ? `নিচের এলোমেলো ইনবক্স/মেসেজ থেকে প্রতিটি অর্ডার আলাদা করে একটি Markdown টেবিলে সাজাও। কলাম: নাম | ফোন | ঠিকানা | পণ্য ও সাইজ | দাম/COD | সতর্কতা (অসম্পূর্ণ ঠিকানা বা ভুল ফোন নম্বর হলে স্পষ্টভাবে লিখবে)। টেবিলের নিচে একটি CSV কোড ব্লকও দেবে যাতে সহজে কপি করা যায়।\n\nমেসেজসমূহ:\n${rawOrders.trim()}`
        : `Extract every order from these raw inbox messages into a clean Markdown table with columns: Name | Phone | Address | Item/Size | Price/COD | Warning (flag incomplete addresses or invalid phone numbers). Include a CSV code block below for easy export.\n\nMessages:\n${rawOrders.trim()}`;
    await runStreamTool(prompt, 'fast', setOrdersOut, setOrdersLoading, setOrdersError);
  };

  // Inbox & Comment Replies (docs/12)
  const [buyerMsg, setBuyerMsg] = useState('');
  const [replyType, setReplyType] = useState<'inbox' | 'comment' | 'complaint' | 'review'>('inbox');
  const [replyOut, setReplyOut] = useState('');
  const [replyLoading, setReplyLoading] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  const handleGenerateReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyerMsg.trim() || replyLoading) return;
    const prompt =
      lang === 'bn'
        ? `তুমি একজন ভদ্র ও দক্ষ অনলাইন শপ ইনবক্স সহকারী। শুধু নিচে দেওয়া দোকানের তথ্য ব্যবহার করবে — নিজে থেকে কোনো ডিসকাউন্ট বা মিথ্যা প্রতিশ্রুতি দেবে না। অনিশ্চিত হলে "আমাদের প্রতিনিধি নিশ্চিত করবেন" লিখবে।${shopContext}\nধরন: ${replyType}\nক্রেতার মেসেজ/কমেন্ট: "${buyerMsg.trim()}"\n\n২টি সংক্ষিপ্ত ও বাস্তবসম্মত উত্তর লিখে দাও (একটি অতি সংক্ষিপ্ত, আরেকটি একটু আন্তরিক)।`
        : `Write 2 polite, factual customer replies (one short, one warm). Never invent discounts or unverified stock/policies. Defer uncertain facts to a human agent.${shopContext}\nType: ${replyType}\nCustomer message: "${buyerMsg.trim()}"`;
    await runStreamTool(prompt, 'fast', setReplyOut, setReplyLoading, setReplyError);
  };

  // 30-Day Content Calendar (docs/12)
  const [calProduct, setCalProduct] = useState('');
  const [calOccasion, setCalOccasion] = useState('সাধারণ মাস (Regular Month)');
  const [calOut, setCalOut] = useState('');
  const [calLoading, setCalLoading] = useState(false);
  const [calError, setCalError] = useState<string | null>(null);

  const handleGenerateCalendar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!calProduct.trim() || calLoading) return;
    const prompt =
      lang === 'bn'
        ? `নিচের পণ্য ও ক্যাম্পেইনের জন্য ৩০ দিনের ফেসবুক/ইনস্টাগ্রাম/টিকটক কনটেন্ট ক্যালেন্ডার তৈরি করো (দিন ১ থেকে দিন ৩০ পর্যন্ত Markdown টেবিলে)। কলাম: দিন | পোস্টের ধরন (Reel/Photo/Live/Offer/FAQ) | বিষয় ও হুক | Call to Action।\nপণ্য/পেজ: ${calProduct.trim()}\nক্যাম্পেইন/মৌসুম: ${calOccasion}${shopContext}`
        : `Build a 30-day social media content calendar (Day 1 to Day 30 in a Markdown table) with columns: Day | Format (Reel/Photo/Live/Offer/FAQ) | Topic & Hook | Call to Action.\nProduct/Page: ${calProduct.trim()}\nCampaign/Season: ${calOccasion}${shopContext}`;
    await runStreamTool(prompt, 'deep', setCalOut, setCalLoading, setCalError);
  };

  const tabs: Array<{ id: EcoTab; bn: string; en: string; icon: React.ReactNode }> = [
    { id: 'kit', bn: 'প্রোডাক্ট কিট', en: 'Product Kit', icon: <ShoppingBag size={13} /> },
    { id: 'ads', bn: 'অ্যাড বিশ্লেষণ', en: 'Ads', icon: <Megaphone size={13} /> },
    { id: 'profit', bn: 'লাভ হিসাব', en: 'Profit', icon: <Calculator size={13} /> },
    { id: 'orders', bn: 'অর্ডার টেবিল', en: 'Orders', icon: <ClipboardList size={13} /> },
    { id: 'inbox', bn: 'ইনবক্স উত্তর', en: 'Inbox', icon: <MessageSquareText size={13} /> },
    { id: 'calendar', bn: '৩০ দিন ক্যালেন্ডার', en: '30-Day Plan', icon: <CalendarDays size={13} /> },
  ];

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex flex-col gap-3 border-b border-neutral-200 dark:border-neutral-800 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-2xl font-bold tracking-tight">
                {lang === 'bn' ? 'ই-কমার্স ও অ্যাড হাব' : 'E-Commerce & Ads Hub'}
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                {lang === 'bn'
                  ? 'প্রোডাক্ট কিট, অর্ডার টেবিল, ইনবক্স রিপ্লাই, ৩০ দিনের ক্যালেন্ডার, COD লাভ ও অ্যাড বিশ্লেষণ।'
                  : 'Product kits, order extraction, inbox replies, 30-day calendar, COD profit, and ad audits.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border cursor-pointer self-start shrink-0 ${
                profileOpen
                  ? `${accent.border} ${accent.soft} ${accent.text}`
                  : 'border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
              }`}
            >
              <Store size={14} />
              <span>
                {shopProfile.shopName
                  ? shopProfile.shopName
                  : lang === 'bn' ? 'দোকানের প্রোফাইল' : 'Shop Profile'}
              </span>
            </button>
          </div>

          {profileOpen && (
            <form
              onSubmit={handleSaveShopProfile}
              className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
            >
              <input
                type="text"
                value={shopProfile.shopName}
                onChange={(e) => setShopProfile({ ...shopProfile, shopName: e.target.value })}
                placeholder={lang === 'bn' ? 'দোকানের নাম' : 'Shop name'}
                className="px-3 py-2 rounded-lg text-xs bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
              />
              <input
                type="text"
                value={shopProfile.deliveryCharge}
                onChange={(e) => setShopProfile({ ...shopProfile, deliveryCharge: e.target.value })}
                placeholder={lang === 'bn' ? 'ডেলিভারি চার্জ' : 'Delivery charge'}
                className="px-3 py-2 rounded-lg text-xs bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
              />
              <input
                type="text"
                value={shopProfile.returnPolicy}
                onChange={(e) => setShopProfile({ ...shopProfile, returnPolicy: e.target.value })}
                placeholder={lang === 'bn' ? 'রিটার্ন নীতি' : 'Return policy'}
                className="px-3 py-2 rounded-lg text-xs bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
              />
              <div className="flex gap-2">
                <select
                  value={shopProfile.tone}
                  onChange={(e) => setShopProfile({ ...shopProfile, tone: e.target.value as ShopProfile['tone'] })}
                  className="flex-1 px-2.5 py-2 rounded-lg text-xs bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
                >
                  <option value="friendly">{lang === 'bn' ? 'বন্ধুসুলভ' : 'Friendly'}</option>
                  <option value="formal">{lang === 'bn' ? 'ভদ্র / ফরমাল' : 'Formal'}</option>
                  <option value="energetic">{lang === 'bn' ? 'উদ্যমী' : 'Energetic'}</option>
                </select>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className={`px-3 py-2 rounded-lg text-xs font-medium cursor-pointer shrink-0 ${accent.solid}`}
                >
                  {profileSaved ? '✓' : lang === 'bn' ? 'সেভ' : 'Save'}
                </button>
              </div>
            </form>
          )}

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition whitespace-nowrap shrink-0 ${
                  subTab === t.id
                    ? `${accent.border} ${accent.soft} ${accent.text}`
                    : 'bg-white dark:bg-[#161c1a] border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {t.icon}
                <span>{lang === 'bn' ? t.bn : t.en}</span>
              </button>
            ))}
          </div>
        </div>

        {subTab === 'kit' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <form
              onSubmit={handleGenerateKit}
              className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-5 space-y-4"
            >
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                  {lang === 'bn' ? 'পণ্যের নাম' : 'Product Name'}
                </label>
                <input
                  type="text"
                  required
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: সুতি প্রিমিয়াম পাঞ্জাবি' : 'e.g. Cotton Panjabi'}
                  className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
                >
                  <option value="Fashion & Clothing">Fashion & Clothing</option>
                  <option value="Electronics & Gadgets">Electronics & Gadgets</option>
                  <option value="Beauty & Skincare">Beauty & Skincare</option>
                  <option value="Home & Kitchen">Home & Kitchen</option>
                  <option value="Food & Organic">Food & Organic</option>
                </select>
                <input
                  type="text"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder={lang === 'bn' ? 'দাম (যেমন: ৯৯০ টাকা)' : 'Price (e.g. 990 BDT)'}
                  className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
                />
              </div>

              <textarea
                rows={3}
                value={keyFeature}
                onChange={(e) => setKeyFeature(e.target.value)}
                placeholder={lang === 'bn' ? 'আসল বৈশিষ্ট্য: সাইজ, কাপড়, ওয়ারেন্টি, ডেলিভারি তথ্য' : 'Verified facts: size, fabric, warranty, delivery'}
                className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none resize-none"
              />

              {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

              <button
                type="submit"
                disabled={loading || !productName.trim()}
                className={`w-full py-2.5 px-4 rounded-lg text-sm font-medium cursor-pointer disabled:opacity-50 ${accent.solid}`}
              >
                {loading
                  ? lang === 'bn' ? 'কিট তৈরি হচ্ছে...' : 'Generating kit...'
                  : lang === 'bn' ? 'সম্পূর্ণ প্রোডাক্ট কিট তৈরি করুন' : 'Generate Complete Product Kit'}
              </button>
            </form>

            <div className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-5 min-h-[300px] flex flex-col">
              <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3 mb-3">
                <h3 className="text-sm font-semibold">{lang === 'bn' ? 'প্রোডাক্ট কিট' : 'Generated Kit'}</h3>
                {result && (
                  <button
                    onClick={() => copyText('kit', result)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    {copiedKey === 'kit' ? <Check size={13} className={accent.text} /> : <Copy size={13} />}
                    <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                  </button>
                )}
              </div>
              {result ? (
                <div className="text-sm flex-1">
                  <MarkdownRenderer text={result} lang={lang} accent={accent} />
                </div>
              ) : (
                <p className="text-sm text-neutral-500 my-auto text-center">
                  {lang === 'bn'
                    ? 'পণ্যের আসল তথ্য দিলে ক্যাপশন, রিলস স্ক্রিপ্ট, লেআউট, ইনবক্স উত্তর ও FAQ তৈরি হবে।'
                    : 'Enter product facts to generate captions, Reels script, layout, replies & FAQs.'}
                </p>
              )}
            </div>
          </div>
        )}

        {subTab === 'ads' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { label: 'CTR', val: `${ctr.toFixed(2)}%` },
                { label: 'CPC', val: `৳ ${cpc.toFixed(2)}` },
                { label: 'CPM', val: `৳ ${cpm.toFixed(0)}` },
                { label: 'CPA', val: `৳ ${cpa.toFixed(0)}` },
                { label: 'ROAS', val: `${roas.toFixed(2)}x` },
              ].map((m) => (
                <div key={m.label} className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-4">
                  <p className="text-[11px] text-neutral-500">{m.label}</p>
                  <p className="text-xl font-bold font-data">{m.val}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <form
                onSubmit={handleAnalyzeAd}
                className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-5 space-y-4"
              >
                <div className="grid grid-cols-3 gap-2">
                  {(['Facebook', 'Google', 'TikTok'] as const).map((plat) => (
                    <button
                      key={plat}
                      type="button"
                      onClick={() => setAdPlatform(plat)}
                      className={`py-2 px-3 rounded-lg text-xs font-medium border cursor-pointer ${
                        adPlatform === plat
                          ? `${accent.border} ${accent.soft} ${accent.text}`
                          : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400'
                      }`}
                    >
                      {plat}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[
                    { bn: 'খরচ (৳)', en: 'Spend', val: adSpend, set: setAdSpend },
                    { bn: 'ইমপ্রেশন', en: 'Impressions', val: adImpressions, set: setAdImpressions },
                    { bn: 'ক্লিক', en: 'Clicks', val: adClicks, set: setAdClicks },
                    { bn: 'অর্ডার', en: 'Orders', val: adOrders, set: setAdOrders },
                    { bn: 'বিক্রি (৳)', en: 'Revenue', val: adRevenue, set: setAdRevenue },
                  ].map((f) => (
                    <div key={f.en} className="space-y-1">
                      <label className="text-[11px] text-neutral-500">{lang === 'bn' ? f.bn : f.en}</label>
                      <input
                        type="number"
                        min="0"
                        value={f.val}
                        onChange={(e) => f.set(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg text-sm font-data bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
                      />
                    </div>
                  ))}
                </div>
                <textarea
                  rows={2}
                  value={adCopyText}
                  onChange={(e) => setAdCopyText(e.target.value)}
                  placeholder={lang === 'bn' ? 'বর্তমান অ্যাড কপি (ঐচ্ছিক)' : 'Current ad copy (optional)'}
                  className="w-full px-3.5 py-2 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none resize-none"
                />
                {adError && <p className="text-xs text-red-600">{adError}</p>}
                <button
                  type="submit"
                  disabled={adLoading}
                  className={`w-full py-2.5 px-4 rounded-lg text-sm font-medium cursor-pointer disabled:opacity-50 ${accent.solid}`}
                >
                  {adLoading
                    ? lang === 'bn' ? 'বিশ্লেষণ হচ্ছে...' : 'Analyzing...'
                    : lang === 'bn' ? `${adPlatform} অ্যাড বিশ্লেষণ করুন` : `Analyze ${adPlatform} Ad`}
                </button>
              </form>

              <div className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-5 min-h-[280px] flex flex-col">
                <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2.5 mb-3">
                  <span className="text-sm font-semibold">{lang === 'bn' ? 'রিপোর্ট' : 'Audit Report'}</span>
                  {adAnalysis && (
                    <button onClick={() => copyText('ad', adAnalysis)} className="text-xs inline-flex items-center gap-1 cursor-pointer">
                      {copiedKey === 'ad' ? <Check size={13} className={accent.text} /> : <Copy size={13} />}
                      <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                    </button>
                  )}
                </div>
                {adAnalysis ? (
                  <div className="text-sm"><MarkdownRenderer text={adAnalysis} lang={lang} accent={accent} /></div>
                ) : (
                  <p className="text-sm text-neutral-500 my-auto text-center">
                    {lang === 'bn' ? 'খরচ, ক্লিক ও অর্ডার দিয়ে রিপোর্ট নিন।' : 'Enter spend, clicks & orders for a report.'}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {subTab === 'profit' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { bn: 'বিক্রয় মূল্য (৳)', en: 'Selling Price', val: sellPrice, set: setSellPrice },
                  { bn: 'পণ্যের খরচ (৳)', en: 'Product Cost', val: buyCost, set: setBuyCost },
                  { bn: 'প্যাকেজিং খরচ (৳)', en: 'Packaging Cost', val: packagingCost, set: setPackagingCost },
                  { bn: 'ডেলিভারির হার (%)', en: 'Delivery Rate (%)', val: deliveryRatePct, set: setDeliveryRatePct },
                  { bn: 'প্রতি রিটার্নে ক্ষতি (৳)', en: 'Loss per Return (৳)', val: returnLoss, set: setReturnLoss },
                  { bn: 'বর্তমান অ্যাড খরচ/অর্ডার (৳)', en: 'Current Ad Cost/Order', val: adCostPerOrder, set: setAdCostPerOrder },
                ].map((f) => (
                  <div key={f.en} className="space-y-1">
                    <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                      {lang === 'bn' ? f.bn : f.en}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={f.val}
                      onChange={(e) => f.set(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg text-sm font-data bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
                    />
                  </div>
                ))}
              </div>

              <div className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-200 dark:divide-neutral-800">
                <div className="p-5 space-y-1">
                  <p className="text-xs text-neutral-500">
                    {lang === 'bn' ? 'প্রতি অর্ডারে সর্বোচ্চ বিজ্ঞাপন খরচ (Break-even CPA)' : 'Max Ad Spend per Order (Break-even CPA)'}
                  </p>
                  <p className="text-3xl font-bold font-data text-emerald-700 dark:text-emerald-400">
                    ৳ {maxAdCostPerOrder.toFixed(0)}
                  </p>
                </div>
                <div className="grid grid-cols-3 divide-x divide-neutral-200 dark:divide-neutral-800 text-sm">
                  <div className="p-4">
                    <p className="text-[11px] text-neutral-500">{lang === 'bn' ? 'ডেলিভারিতে লাভ' : 'Delivered Profit'}</p>
                    <p className="font-semibold font-data">৳ {profitWhenDelivered.toFixed(0)}</p>
                  </div>
                  <div className="p-4">
                    <p className="text-[11px] text-neutral-500">{lang === 'bn' ? 'প্রকৃত নিট লাভ' : 'Expected Net'}</p>
                    <p className={`font-semibold font-data ${expectedNetProfit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600'}`}>
                      ৳ {expectedNetProfit.toFixed(0)}
                    </p>
                  </div>
                  <div className="p-4">
                    <p className="text-[11px] text-neutral-500">{lang === 'bn' ? 'মার্জিন' : 'Margin'}</p>
                    <p className="font-semibold font-data">{marginPct.toFixed(1)}%</p>
                  </div>
                </div>
                <div className="p-4 space-y-2">
                  <p className="text-[11px] font-medium text-neutral-500">
                    {lang === 'bn' ? '১, ২ ও ৩ পিসের কম্বো অফার আইডিয়া (৫% ও ১০% ছাড়ে)' : '1, 2 & 3-Piece Combo Offers (5% & 10% off)'}
                  </p>
                  <div className="grid grid-cols-3 gap-2 text-xs font-data">
                    {[1, 2, 3].map((qty) => {
                      const discount = qty === 2 ? 0.95 : qty === 3 ? 0.9 : 1;
                      const comboPrice = sell * qty * discount;
                      const comboCost = (buy + pkg) * qty;
                      const comboMaxCpa = delRate * (comboPrice - comboCost) - retRate * retLoss;
                      return (
                        <div key={qty} className="rounded-lg bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 p-2.5">
                          <p className="font-sans font-medium">{qty} {lang === 'bn' ? 'পিস' : 'pcs'}</p>
                          <p className="text-neutral-700 dark:text-neutral-200">৳ {comboPrice.toFixed(0)}</p>
                          <p className="text-[10.5px] text-neutral-500">Max CPA ৳{comboMaxCpa.toFixed(0)}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {subTab === 'orders' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <form onSubmit={handleExtractOrders} className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
              <label className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                {lang === 'bn' ? 'ইনবক্সের এলোমেলো অর্ডার মেসেজ পেস্ট করুন' : 'Paste messy inbox/WhatsApp order messages'}
              </label>
              <textarea
                rows={7}
                required
                value={rawOrders}
                onChange={(e) => setRawOrders(e.target.value)}
                placeholder={lang === 'bn' ? 'উদাহরণ: ভাই আমার নাম করিম, ফোন 017..., ঠিকানা মিরপুর ১০, ২টা কালো পাঞ্জাবি L সাইজ...' : 'e.g. Name Rahim, 017..., Mirpur 10, 2 black shirts L size...'}
                className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none resize-none"
              />
              {ordersError && <p className="text-xs text-red-600">{ordersError}</p>}
              <button
                type="submit"
                disabled={ordersLoading || !rawOrders.trim()}
                className={`w-full py-2.5 rounded-lg text-sm font-medium cursor-pointer disabled:opacity-50 ${accent.solid}`}
              >
                {ordersLoading
                  ? lang === 'bn' ? 'টেবিল তৈরি হচ্ছে...' : 'Extracting...'
                  : lang === 'bn' ? 'অর্ডার টেবিল ও CSV বানান' : 'Extract Orders Table & CSV'}
              </button>
            </form>

            <div className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-5 min-h-[300px] flex flex-col">
              <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2.5 mb-3">
                <span className="text-sm font-semibold">{lang === 'bn' ? 'সাজানো অর্ডার তালিকা' : 'Structured Orders'}</span>
                {ordersOut && (
                  <button onClick={() => copyText('orders', ordersOut)} className="text-xs inline-flex items-center gap-1 cursor-pointer">
                    {copiedKey === 'orders' ? <Check size={13} className={accent.text} /> : <Copy size={13} />}
                    <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                  </button>
                )}
              </div>
              {ordersOut ? (
                <div className="text-sm overflow-x-auto"><MarkdownRenderer text={ordersOut} lang={lang} accent={accent} /></div>
              ) : (
                <p className="text-sm text-neutral-500 my-auto text-center">
                  {lang === 'bn'
                    ? 'নাম, ফোন, ঠিকানা ও পণ্য আলাদা করে ভুল ফোন/অসম্পূর্ণ ঠিকানা ধরিয়ে দেবে।'
                    : 'Parses names, phones, addresses & items and flags missing details.'}
                </p>
              )}
            </div>
          </div>
        )}

        {subTab === 'inbox' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <form onSubmit={handleGenerateReply} className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'inbox', bn: 'ইনবক্স প্রশ্ন', en: 'Inbox' },
                  { id: 'comment', bn: 'কমেন্ট উত্তর', en: 'Comment' },
                  { id: 'complaint', bn: 'অভিযোগ', en: 'Complaint' },
                  { id: 'review', bn: 'রিভিউ অনুরোধ', en: 'Review Ask' },
                ].map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setReplyType(r.id as typeof replyType)}
                    className={`px-3 py-1.5 rounded-lg text-xs border cursor-pointer ${
                      replyType === r.id
                        ? `${accent.border} ${accent.soft} ${accent.text} font-medium`
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {lang === 'bn' ? r.bn : r.en}
                  </button>
                ))}
              </div>
              <textarea
                rows={4}
                required
                value={buyerMsg}
                onChange={(e) => setBuyerMsg(e.target.value)}
                placeholder={lang === 'bn' ? 'ক্রেতার মেসেজ বা কমেন্ট লিখুন (যেমন: ভাই দাম কত? কমানো যাবে?)' : 'Paste buyer message or comment...'}
                className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none resize-none"
              />
              {replyError && <p className="text-xs text-red-600">{replyError}</p>}
              <button
                type="submit"
                disabled={replyLoading || !buyerMsg.trim()}
                className={`w-full py-2.5 rounded-lg text-sm font-medium cursor-pointer disabled:opacity-50 ${accent.solid}`}
              >
                {replyLoading
                  ? lang === 'bn' ? 'উত্তর লেখা হচ্ছে...' : 'Drafting...'
                  : lang === 'bn' ? 'ভদ্র ও তথ্যভিত্তিক উত্তর লিখুন' : 'Draft Polite Reply'}
              </button>
            </form>

            <div className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-5 min-h-[260px] flex flex-col">
              <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2.5 mb-3">
                <span className="text-sm font-semibold">{lang === 'bn' ? 'প্রস্তাবিত উত্তর' : 'Suggested Replies'}</span>
                {replyOut && (
                  <button onClick={() => copyText('reply', replyOut)} className="text-xs inline-flex items-center gap-1 cursor-pointer">
                    {copiedKey === 'reply' ? <Check size={13} className={accent.text} /> : <Copy size={13} />}
                    <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                  </button>
                )}
              </div>
              {replyOut ? (
                <div className="text-sm"><MarkdownRenderer text={replyOut} lang={lang} accent={accent} /></div>
              ) : (
                <p className="text-sm text-neutral-500 my-auto text-center">
                  {lang === 'bn'
                    ? 'উপরে "দোকানের প্রোফাইল" সেট করলে সব উত্তর আপনার ডেলিভারি চার্জ ও রিটার্ন নীতি মেনে তৈরি হবে।'
                    : 'Set your Shop Profile above so replies match your real policies.'}
                </p>
              )}
            </div>
          </div>
        )}

        {subTab === 'calendar' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <form onSubmit={handleGenerateCalendar} className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-5 space-y-3">
              <input
                type="text"
                required
                value={calProduct}
                onChange={(e) => setCalProduct(e.target.value)}
                placeholder={lang === 'bn' ? 'আপনার পেজ বা পণ্যের নাম' : 'Your shop or product line'}
                className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
              />
              <select
                value={calOccasion}
                onChange={(e) => setCalOccasion(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg text-sm bg-neutral-50 dark:bg-[#0e1211] border border-neutral-200 dark:border-neutral-800 outline-none"
              >
                <option value="সাধারণ মাস (Regular Month)">{lang === 'bn' ? 'সাধারণ মাস' : 'Regular Month'}</option>
                <option value="ঈদ ক্যাম্পেইন (Eid Campaign)">{lang === 'bn' ? 'ঈদ ক্যাম্পেইন' : 'Eid Campaign'}</option>
                <option value="পহেলা বৈশাখ (Pohela Boishakh)">{lang === 'bn' ? 'পহেলা বৈশাখ' : 'Pohela Boishakh'}</option>
                <option value="শীতকালীন অফার (Winter Sale)">{lang === 'bn' ? 'শীতকালীন অফার' : 'Winter Sale'}</option>
                <option value="১১.১১ মেগা সেল (11.11 Mega Sale)">{lang === 'bn' ? '১১.১১ মেগা সেল' : '11.11 Mega Sale'}</option>
              </select>
              {calError && <p className="text-xs text-red-600">{calError}</p>}
              <button
                type="submit"
                disabled={calLoading || !calProduct.trim()}
                className={`w-full py-2.5 rounded-lg text-sm font-medium cursor-pointer disabled:opacity-50 ${accent.solid}`}
              >
                {calLoading
                  ? lang === 'bn' ? 'ক্যালেন্ডার তৈরি হচ্ছে...' : 'Building calendar...'
                  : lang === 'bn' ? '৩০ দিনের কনটেন্ট ক্যালেন্ডার বানান' : 'Generate 30-Day Calendar'}
              </button>
            </form>

            <div className="rounded-xl bg-white dark:bg-[#161c1a] border border-neutral-200 dark:border-neutral-800 p-5 min-h-[300px] flex flex-col">
              <div className="flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-2.5 mb-3">
                <span className="text-sm font-semibold">{lang === 'bn' ? '৩০ দিনের প্ল্যান' : '30-Day Calendar'}</span>
                {calOut && (
                  <button onClick={() => copyText('cal', calOut)} className="text-xs inline-flex items-center gap-1 cursor-pointer">
                    {copiedKey === 'cal' ? <Check size={13} className={accent.text} /> : <Copy size={13} />}
                    <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                  </button>
                )}
              </div>
              {calOut ? (
                <div className="text-sm overflow-x-auto max-h-[460px] overflow-y-auto">
                  <MarkdownRenderer text={calOut} lang={lang} accent={accent} />
                </div>
              ) : (
                <p className="text-sm text-neutral-500 my-auto text-center">
                  {lang === 'bn'
                    ? 'ঈদ, শীত, পহেলা বৈশাখ বা সাধারণ মাসের জন্য রিলস, লাইভ ও পোস্টের পূর্ণ ৩০ দিনের প্ল্যান।'
                    : 'Full 30-day schedule covering Reels, Lives, offers, and FAQs.'}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
