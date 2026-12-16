'use client';

import { FormEvent, useEffect, useState } from 'react';

interface CommentItem {
  _id: string;
  name: string;
  comment: string;
  _createdAt: string;
}

export function ArticleComments({ slug }: { slug: string }) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [name, setName] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'info' | 'error'; text: string } | null>(null);

  const storageKey = 'geotrexx_comments_' + slug;

  useEffect(() => {
    let active = true;

    async function load() {
      let localList: CommentItem[] = [];
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) localList = JSON.parse(saved);
      } catch {}

      try {
        const res = await fetch('/api/comments?slug=' + encodeURIComponent(slug));
        const data = await res.json();
        const serverList: CommentItem[] = Array.isArray(data?.comments) ? data.comments : [];

        const merged = [...serverList];
        const existingIds = new Set(merged.map((c) => c._id));
        for (const item of localList) {
          if (!existingIds.has(item._id)) merged.push(item);
        }

        if (active) setComments(merged);
      } catch {
        if (active) setComments(localList);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [slug, storageKey]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (name.trim().length < 2 || comment.trim().length < 3) {
      setFeedback({ type: 'error', text: 'Please enter your name and write a comment.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, name: name.trim(), comment: comment.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data?.error || 'Could not post comment.' });
        return;
      }

      if (data.heldForReview) {
        setFeedback({
          type: 'info',
          text: 'Your comment contains links or flagged words and has been held for editorial review.',
        });
      } else if (data.comment) {
        const updated = [data.comment, ...comments];
        setComments(updated);
        if (data.persisted === 'local') {
          try {
            localStorage.setItem(storageKey, JSON.stringify(updated));
          } catch {}
        }
        setFeedback({ type: 'success', text: 'Comment published.' });
      }

      setName('');
      setComment('');
    } catch {
      setFeedback({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const feedbackColor =
    feedback?.type === 'error'
      ? 'text-[#C8102E]'
      : feedback?.type === 'info'
      ? 'text-[#0D0D0D]'
      : 'text-emerald-700';

  return (
    <section aria-label="Reader Discussion" className="mt-10">
      {/* GEOTREXX Crimson & Dark Slate Editorial Bar */}
      <div className="w-full h-1 flex mb-4">
        <span className="w-24 bg-[#C8102E]" />
        <span className="flex-1 bg-[#0D0D0D]" />
      </div>

      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-base sm:text-lg font-sans font-black uppercase tracking-wider text-[#0D0D0D] m-0">
          Reader Discussion
        </h2>
        <span className="bg-[#0D0D0D] text-white text-[11px] font-mono font-bold uppercase tracking-widest px-2.5 py-1">
          {comments.length} {comments.length === 1 ? 'Comment' : 'Comments'}
        </span>
      </div>

      <form
        onSubmit={handleSubmit}
        className="border-2 border-[#0D0D0D] bg-white p-4 sm:p-6"
      >
        <div className="space-y-3.5">
          <div>
            <label htmlFor="comment-name" className="block text-[10px] font-mono font-bold uppercase tracking-widest text-gray-600 mb-1.5">
              Display Name
            </label>
            <input
              id="comment-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your name"
              maxLength={80}
              required
              className="w-full border border-gray-300 bg-neutral-50 focus:bg-white focus:border-[#0D0D0D] px-3.5 py-2.5 text-sm font-sans text-[#0D0D0D] placeholder:text-gray-400 focus:outline-none transition-colors"
            />
          </div>

          <div>
            <label htmlFor="comment-body" className="block text-[10px] font-mono font-bold uppercase tracking-widest text-gray-600 mb-1.5">
              Your Perspective
            </label>
            <textarea
              id="comment-body"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Join the conversation on this report..."
              rows={4}
              maxLength={1500}
              required
              className="w-full border border-gray-300 bg-neutral-50 focus:bg-white focus:border-[#0D0D0D] px-3.5 py-2.5 text-sm font-sans text-[#0D0D0D] placeholder:text-gray-400 focus:outline-none resize-y transition-colors"
            />
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-xs font-mono text-gray-500 m-0">
            Keep discussions constructive. Links or abusive language are held for moderation.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="bg-[#C8102E] hover:bg-[#0D0D0D] disabled:opacity-60 text-white text-xs font-mono font-bold uppercase tracking-widest px-6 py-3 cursor-pointer transition-colors shrink-0 border-0"
          >
            {submitting ? 'Posting...' : 'Post Comment'}
          </button>
        </div>

        {feedback && (
          <p className={'mt-3 text-xs font-mono font-bold ' + feedbackColor}>
            {feedback.text}
          </p>
        )}
      </form>

      {comments.length > 0 && (
        <div className="mt-6 space-y-4">
          {comments.map((item) => (
            <div
              key={item._id}
              className="border-y border-r border-gray-200 border-l-4 border-l-[#C8102E] bg-white p-4"
            >
              <div className="flex items-center justify-between gap-3 mb-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 bg-[#0D0D0D] text-white flex items-center justify-center text-xs font-mono font-bold uppercase shrink-0">
                    {item.name.charAt(0)}
                  </span>
                  <span className="text-sm font-sans font-bold text-[#0D0D0D]">
                    {item.name}
                  </span>
                </div>
                <time className="text-[11px] font-mono text-gray-500">
                  {new Date(item._createdAt).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </time>
              </div>
              <p className="text-sm font-serif text-gray-800 leading-relaxed whitespace-pre-line m-0 pl-9">
                {item.comment}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default ArticleComments;
