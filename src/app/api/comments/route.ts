import { NextRequest, NextResponse } from 'next/server';
import { client } from '../../../sanity/lib/client';

const LINK_REGEX = /(https?:\/\/|www\.|[a-z0-9-]+\.(com|net|org|io|gh|co|xyz|ru|cn)\b)/i;
const ABUSE_REGEX = /\b(fuck|shit|bitch|bastard|idiot|stupid|scam|kill yourself)\b/i;

export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get('slug')?.trim();
  if (!slug) {
    return NextResponse.json({ comments: [] });
  }

  try {
    const comments = await client.fetch(
      `*[_type == "comment" && slug == $slug && approved == true] | order(_createdAt desc) {
        _id,
        name,
        comment,
        _createdAt
      }`,
      { slug },
      { cache: 'no-store' }
    );
    return NextResponse.json({ comments: Array.isArray(comments) ? comments : [] });
  } catch (err) {
    console.error('Fetch comments error:', err);
    return NextResponse.json({ comments: [] });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const slug = String(body?.slug || '').trim();
    const name = String(body?.name || '').trim();
    const comment = String(body?.comment || '').trim();

    if (!slug || name.length < 2 || comment.length < 3) {
      return NextResponse.json(
        { error: 'Please enter your name and a valid comment.' },
        { status: 400 }
      );
    }

    if (name.length > 80 || comment.length > 1500) {
      return NextResponse.json(
        { error: 'Comment exceeds maximum length.' },
        { status: 400 }
      );
    }

    const heldForReview = LINK_REGEX.test(comment) || ABUSE_REGEX.test(comment) || ABUSE_REGEX.test(name);
    const token = process.env.SANITY_API_TOKEN || process.env.SANITY_WRITE_TOKEN;

    const newItem = {
      _id: `local-${Date.now()}`,
      name,
      comment,
      _createdAt: new Date().toISOString(),
    };

    if (token) {
      const writeClient = client.withConfig({ token, useCdn: false });
      const created = await writeClient.create({
        _type: 'comment',
        slug,
        name,
        comment,
        approved: !heldForReview,
      });

      return NextResponse.json({
        ok: true,
        persisted: 'sanity',
        heldForReview,
        comment: {
          _id: created._id,
          name,
          comment,
          _createdAt: created._createdAt || newItem._createdAt,
        },
      });
    }

    return NextResponse.json({
      ok: true,
      persisted: 'local',
      heldForReview,
      comment: newItem,
    });
  } catch (err) {
    console.error('Submit comment error:', err);
    return NextResponse.json(
      { error: 'Unable to submit comment right now. Please try again.' },
      { status: 500 }
    );
  }
}
