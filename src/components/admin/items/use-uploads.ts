import { useEffect, useRef } from 'react';
import { inTurns } from '@/lib/in-turns';
import { UPLOAD_MAX_BYTES } from '@/lib/limits';
import { fail, type Result } from '@/lib/result';
import type { PhotoRow } from '@/server/services/photos';

type Answer = Result<PhotoRow>;
type Listener = { onProgress: (percent: number) => void; onAnswer: (answer: Answer) => void };

/** Two at a time, as the server works on them: the others would only wait there. */
const inTurn = inTurns(2);

/** With XMLHttpRequest, because fetch does not say how much has been sent. */
const send = (file: File, onProgress: Listener['onProgress'], signal: AbortSignal) =>
  new Promise<Answer>((done) => {
    if (file.size > UPLOAD_MAX_BYTES) return done(fail({ code: 'VALIDATION', field: 'size' }));
    const request = new XMLHttpRequest();
    const lost = () => done(fail({ code: 'UNKNOWN' }));
    signal.addEventListener('abort', () => request.abort());
    request.upload.onprogress = ({ loaded, total }) => onProgress(Math.floor((loaded / total) * 100));
    request.onload = () => (request.response?.error || request.response?.ok ? done(request.response) : lost());
    request.onerror = lost;
    request.onabort = lost;
    request.open('POST', '/api/uploads');
    request.responseType = 'json';
    request.send(file);
  });

/** Uploads that end when the page is left. One that was stopped is never heard of again. */
export function useUploads() {
  const running = useRef(new Map<string, AbortController>());
  useEffect(() => {
    const all = running.current;
    return () => {
      for (const one of all.values()) one.abort();
    };
  }, []);

  const start = (key: string, file: File, { onProgress, onAnswer }: Listener) => {
    const controller = new AbortController();
    const { signal } = controller;
    running.current.set(key, controller);
    void inTurn(async () => {
      if (!signal.aborted) return send(file, onProgress, signal);
    }).then((answer) => {
      if (answer && !signal.aborted) onAnswer(answer);
    });
  };
  return { start, stop: (key: string) => running.current.get(key)?.abort() };
}
