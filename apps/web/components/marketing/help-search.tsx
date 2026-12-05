'use client';

import { useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  CalendarDays,
  Camera,
  CreditCard,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type HelpTopicIcon = 'upload' | 'calendar' | 'camera' | 'credit-card' | 'shield-check';

export interface HelpTopicItem {
  q: string;
  a: string;
}

export interface HelpTopic {
  id: string;
  icon: HelpTopicIcon;
  title: string;
  items: HelpTopicItem[];
}

const TOPIC_ICONS: Record<HelpTopicIcon, typeof Upload> = {
  upload: Upload,
  calendar: CalendarDays,
  camera: Camera,
  'credit-card': CreditCard,
  'shield-check': ShieldCheck,
};

const QUICK_LINKS = [
  { href: '/import/guide', label: 'Import guide', description: 'CSV formats & column mapping' },
  { href: '/pricing', label: 'Pricing', description: 'Plans & 14-day cardless trial' },
  { href: '/contact', label: 'Contact', description: 'Reach the support queue' },
  { href: '/demo', label: 'Live demo', description: 'Explore the terminal' },
] as const;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlightMatch(text: string, query: string): ReactNode {
  const trimmed = query.trim();
  if (!trimmed) return text;

  const pattern = new RegExp(`(${escapeRegExp(trimmed)})`, 'gi');
  const parts = text.split(pattern);
  const lowerQuery = trimmed.toLowerCase();

  return parts.map((part, index) =>
    part.toLowerCase() === lowerQuery ? (
      <mark
        key={`${index}-${part}`}
        className="rounded bg-[color:var(--color-blue-500)]/20 px-0.5 text-[color:var(--color-ink)]"
      >
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export function HelpSearch({ topics }: { topics: HelpTopic[] }) {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const totalCount = useMemo(
    () => topics.reduce((sum, topic) => sum + topic.items.length, 0),
    [topics]
  );

  const filteredTopics = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return topics
      .filter((topic) => selectedCategory === 'All' || topic.title === selectedCategory)
      .map((topic) => {
        if (!normalizedQuery) return topic;

        const topicMatches = topic.title.toLowerCase().includes(normalizedQuery);
        const matchingItems = topic.items.filter(
          (item) =>
            topicMatches ||
            item.q.toLowerCase().includes(normalizedQuery) ||
            item.a.toLowerCase().includes(normalizedQuery)
        );

        return {
          ...topic,
          items: matchingItems,
        };
      })
      .filter((topic) => topic.items.length > 0);
  }, [topics, selectedCategory, query]);

  const resultCount = useMemo(
    () => filteredTopics.reduce((sum, topic) => sum + topic.items.length, 0),
    [filteredTopics]
  );

  const categories = useMemo(() => ['All', ...topics.map((topic) => topic.title)], [topics]);

  return (
    <div className="mt-8 space-y-6">
      <div className="surface rounded-2xl p-4 sm:p-5">
        <div className="relative">
          <label htmlFor="help-search-input" className="sr-only">
            Search help topics
          </label>
          <Search
            size={15}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[color:var(--color-muted)]"
          />
          <input
            id="help-search-input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search help topics..."
            aria-label="Search help topics"
            className="h-10 w-full rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-panel)] pr-9 pl-10 text-[13px] text-[color:var(--color-ink)] placeholder:text-[color:var(--color-muted-dim)] focus:border-[color:var(--color-blue-500)] focus:outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-[color:var(--color-muted)] transition-colors hover:text-[color:var(--color-ink)]"
            >
              <X size={14} />
            </button>
          ) : null}
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by topic">
            {categories.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedCategory(category)}
                  className={cn(
                    'rounded-full border px-3 py-1 text-[11.5px] font-medium transition-colors',
                    active
                      ? 'border-[color:var(--color-blue-500)] bg-[color:var(--color-blue-500)] text-white'
                      : 'border-[color:var(--color-line)] bg-[color:var(--color-panel)] text-[color:var(--color-muted)] hover:border-[color:var(--color-line-strong)] hover:text-[color:var(--color-ink)]'
                  )}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <p className="text-[11.5px] text-[color:var(--color-muted)]" aria-live="polite">
            {resultCount === totalCount
              ? `${totalCount} ${totalCount === 1 ? 'answer' : 'answers'}`
              : `${resultCount} of ${totalCount} ${totalCount === 1 ? 'answer' : 'answers'}`}
          </p>
        </div>
      </div>

      {filteredTopics.length === 0 ? (
        <div className="surface rounded-2xl p-6 text-center">
          <p className="text-[13px] font-medium text-[color:var(--color-ink)]">
            No help topics matched &ldquo;{query.trim()}&rdquo;
          </p>
          <p className="mt-1 text-[12px] text-[color:var(--color-muted)]">
            Try a different keyword or reset the category filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedCategory('All');
            }}
            className="mt-4 inline-flex h-8 items-center rounded-lg border border-[color:var(--color-line)] bg-[color:var(--color-panel)] px-3 text-[12px] font-medium text-[color:var(--color-ink)] transition-colors hover:border-[color:var(--color-line-strong)]"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredTopics.map((topic) => {
            const Icon = TOPIC_ICONS[topic.icon];
            return (
              <section key={topic.id} className="surface rounded-2xl p-5">
                <div className="flex items-center justify-between gap-2 border-b border-[color:var(--color-line-soft)] pb-3">
                  <div className="flex items-center gap-2">
                    <Icon size={15} className="text-[color:var(--color-blue-300)]" aria-hidden="true" />
                    <h2 className="text-[13.5px] font-semibold text-[color:var(--color-ink)]">
                      {highlightMatch(topic.title, query)}
                    </h2>
                  </div>
                  <span className="text-[11px] text-[color:var(--color-muted)]">
                    {topic.items.length} {topic.items.length === 1 ? 'topic' : 'topics'}
                  </span>
                </div>

                <div className="mt-3 grid gap-3">
                  {topic.items.map((item) => (
                    <article
                      key={item.q}
                      className="rounded-xl border border-[color:var(--color-line-soft)] bg-[color:var(--color-panel)]/70 p-3.5"
                    >
                      <h3 className="text-[12.5px] font-medium text-[color:var(--color-ink)]">
                        {highlightMatch(item.q, query)}
                      </h3>
                      <p className="mt-1.5 text-[12px] leading-relaxed text-[color:var(--color-muted)]">
                        {highlightMatch(item.a, query)}
                      </p>
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <div className="surface rounded-2xl p-4 sm:p-5">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-muted)]">
          Quick links
        </p>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="group flex items-start justify-between gap-2 rounded-xl border border-[color:var(--color-line-soft)] bg-[color:var(--color-panel)]/70 p-3 transition-colors hover:border-[color:var(--color-line-strong)]"
            >
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-[color:var(--color-ink)] group-hover:text-[color:var(--color-blue-300)]">
                  {link.label}
                </p>
                <p className="mt-0.5 text-[11px] text-[color:var(--color-muted)]">{link.description}</p>
              </div>
              <ArrowUpRight
                size={13}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-[color:var(--color-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[color:var(--color-blue-300)]"
              />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
