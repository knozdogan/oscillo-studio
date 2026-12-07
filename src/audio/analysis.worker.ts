/// <reference lib="webworker" />
import { Analyzer } from './analyzer';
import type { MainToWorker, PcmMsg, WorkerToMain } from './protocol';

/** Thin adapter: PCM arrives on the worklet port, commands on the worker scope, events go to main. */
const scope = self as unknown as DedicatedWorkerGlobalScope;
const analyzer = new Analyzer((m: WorkerToMain) => scope.postMessage(m));
let port: MessagePort | null = null;

scope.onmessage = (e: MessageEvent<MainToWorker>) => {
  const m = e.data;
  if (m.type === 'init') {
    port?.close();
    port = m.port;
    port.onmessage = (ev: MessageEvent<PcmMsg>) => {
      const d = ev.data;
      if (d?.type !== 'pcm') return;
      analyzer.push(d.samples, d.frame, d.peak);
      port!.postMessage({ type: 'recycle', samples: d.samples }, [d.samples.buffer]);
    };
  }
  analyzer.configure(m);
};
