//! Lock-free, allocation-free hot-path telemetry for low-level hooks.
//!
//! The hook callback only performs atomic increments and a fixed-size ring
//! write. p99 is computed on demand by the watchdog thread.

use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};

const RING_LEN: usize = 256;

pub(crate) struct HookCounters {
    events: AtomicU64,
    ring: [AtomicU64; RING_LEN],
    cursor: AtomicUsize,
}

impl Default for HookCounters {
    fn default() -> Self {
        Self {
            events: AtomicU64::new(0),
            ring: std::array::from_fn(|_| AtomicU64::new(0)),
            cursor: AtomicUsize::new(0),
        }
    }
}

impl HookCounters {
    /// Called on the hook thread; must stay under ~50 ns.
    pub(crate) fn record(&self, elapsed_us: u64) {
        let index = self.cursor.fetch_add(1, Ordering::Relaxed) % RING_LEN;
        self.ring[index].store(elapsed_us, Ordering::Relaxed);
        self.events.fetch_add(1, Ordering::Relaxed);
    }

    pub(crate) fn snapshot(&self) -> crate::HookTelemetry {
        let mut samples: Vec<u64> = self.ring.iter().map(|v| v.load(Ordering::Relaxed)).collect();
        samples.retain(|&v| v > 0);
        samples.sort_unstable();
        let p99 = if samples.is_empty() {
            None
        } else {
            let index = ((samples.len() - 1) * 99) / 100;
            Some(samples[index])
        };
        crate::HookTelemetry {
            events: self.events.load(Ordering::Relaxed),
            callback_p99_us: p99,
            callback_max_us: samples.last().copied(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn computes_p99_within_hook_budget() {
        let counters = HookCounters::default();
        assert_eq!(counters.snapshot().callback_p99_us, None);
        for i in 1..=200u64 {
            counters.record(if i == 200 { 900 } else { 25 });
        }
        let snap = counters.snapshot();
        assert_eq!(snap.events, 200);
        assert_eq!(snap.callback_p99_us, Some(25));
        assert_eq!(snap.callback_max_us, Some(900));
    }
}
