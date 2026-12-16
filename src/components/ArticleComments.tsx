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

  const storageKey = `geotrexx_comments_${slug}`;

  useEffect(() => {
    let active = true;

    async function load() {
      let localList: CommentItem[] = [];
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) localList = JSON.parse(saved);
      } catch {}

      try {
        const res = await fetch(`/api/comments?slug=${encodeURIComponent(slug)}`);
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
        setFeedback({ type: 'success', text: 'Thank you — your comment has been posted.' });
      }

      setName('');
      setComment('');
    } catch {
      setFeedback({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section aria-label="Comments" className="mt-10">
      {/* Ghana Tricolor Accent Divider */}
      <div className="w-full h-[3px] flex mb-4">
        <span className="flex-1 bg-[#C8102E]" />
        <span className="flex-1 bg-[#FCD116]" />
        <span className="flex-1 bg-[#006B3F]" />
      </div>

      <h2 className="text-lg font-sans font-extrabold uppercase tracking-tight text-black mb-4">
        COMMENTS ({comments.length})
      </h2>

      <form
        onSubmit={handleSubmit}
        className="rounded-lg border border-gray-200 bg-[#fafafa] p-4 sm:p-5"
      >
        <div className="space-y-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            maxLength={80}
            required
            className="w-full rounded-md border border-gray-300 bg-white px-3.5 py-2.5 text-sm font-sans text-black placeholder:text-gray-400 focus:border-[#C8102E] focus:outline-none"
          />

          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Write your comment"
            rows={4}
            maxLength={1500}
            required
            className="w-full rounded-md border border-gray-300 bg-white px-3.5 py-2.5 text-sm font-sans text-black placeholder:text-gray-400 focus:border-[#C8102E] focus:outline-none resize-y"
          />
        </div>

        <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-xs font-sans text-gray-500 m-0">
            Be respectful. Comments with links or abusive words are held for review.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-[#C8102E] hover:bg-[#a30d25] disabled:opacity-60 text-white text-sm font-sans font-bold px-5 py-2.5 cursor-pointer transition-colors shrink-0 border-0"
          >
            {submitting ? 'Posting...' : 'Post comment'}
          </button>
        </div>

        {feedback && (
          <p
            className={`mt-3 text-xs font-sans font-medium ${
              feedback.type === 'error'
                ? 'text-red-700'
                : feedback.type === 'info'
                ? 'text-amber-700'
                : 'text-green-700'
            }`}
          >
            {feedback.text}
          </p>
        )}
      </form>

      {comments.length > 0 && (
        <div className="mt-6 space-y-4">
          {comments.map((item) => (
            <div
              key={item._id}
              className="rounded-lg border border-gray-200 bg-white p-4"
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-sm font-sans font-bold text-black">
                  {item.name}
                </span>
                <time className="text-xs font-sans text-gray-400">
                  {new Date(item._createdAt).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </time>
              </div>
              <p className="text-sm font-serif text-gray-800 leading-relaxed whitespace-pre-line m-0">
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
