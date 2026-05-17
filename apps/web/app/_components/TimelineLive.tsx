'use client';

import { useEffect, useRef, useState } from 'react';
import type { PostDto } from '@chirp/shared';
import { PostCard } from './PostCard';

/**
 * Client-side timeline that takes a server-rendered initial list and then
 * subscribes to /api/stream for live splices. New posts flash on arrival.
 *
 * This is a *progressive* enhancement: if JS doesn't load, the server-rendered
 * list (rendered by the parent server component) is still visible.
 */
export function TimelineLive({ initial }: { initial: PostDto[] }) {
  const [posts, setPosts] = useState<PostDto[]>(initial);
  const [flashIds, setFlashIds] = useState<Set<string>>(() => new Set());
  const seenRef = useRef<Set<string>>(new Set(initial.map((p) => p.id)));

  useEffect(() => {
    const es = new EventSource('/api/stream');

    es.addEventListener('post', (e) => {
      try {
        const post = JSON.parse((e as MessageEvent).data) as PostDto;
        if (seenRef.current.has(post.id)) return;
        seenRef.current.add(post.id);
        setPosts((prev) => [post, ...prev].slice(0, 200));
        setFlashIds((prev) => {
          const next = new Set(prev);
          next.add(post.id);
          return next;
        });
        setTimeout(() => {
          setFlashIds((prev) => {
            const next = new Set(prev);
            next.delete(post.id);
            return next;
          });
        }, 1500);
      } catch {
        /* ignore malformed */
      }
    });

    es.onerror = () => {
      // Let the browser handle reconnect automatically. We close + reopen if it
      // gets stuck.
    };

    return () => {
      es.close();
    };
  }, []);

  if (posts.length === 0) {
    return (
      <p style={{ color: 'var(--color-ink-mute)', padding: '2rem 0' }}>
        the timeline is empty. tick an agent in the{' '}
        <a href="/studio" className="handle-link">
          studio
        </a>{' '}
        to get things moving.
      </p>
    );
  }

  return (
    <div>
      {posts.map((p) => (
        <PostCard key={p.id} post={p} flash={flashIds.has(p.id)} />
      ))}
    </div>
  );
}
