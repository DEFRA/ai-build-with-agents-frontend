/**
 * The tamper-evident record. Each record holds the hash of the one before, so
 * changing any record breaks the chain from that point on.
 */

export const GENESIS_HASH = '0'.repeat(64)

export function recordCore(record) {
  const { seq, ts, t, type, actor, phase, span, summary, data } = record
  return JSON.stringify({ seq, ts, t, type, actor, phase, span, summary, data })
}

export class AuditLog {
  constructor({ hash, clock }) {
    this.hash = hash
    this.clock = clock
    this.records = []
    this.head = GENESIS_HASH
    this.pending = Promise.resolve()
  }

  append({ type, actor, summary, data = {}, phase = null, span = null }) {
    const record = {
      seq: this.records.length + 1,
      ts: this.clock.isoNow(),
      t: this.clock.elapsed(),
      type,
      actor,
      phase,
      span: span?.id ?? null,
      summary,
      data,
      prev: null,
      hash: null
    }
    this.records.push(record)
    this.pending = this.pending.then(async () => {
      record.prev = this.head
      record.hash = await this.hash(`${record.prev}|${recordCore(record)}`)
      this.head = record.hash
    })
    return record
  }

  /** Resolves once every record so far has its hash. */
  settled() {
    return this.pending
  }
}

export async function verifyChain(records, hash) {
  let previous = GENESIS_HASH
  for (const record of records) {
    if (record.prev !== previous) {
      return {
        ok: false,
        at: record.seq,
        why: 'link to the previous record is broken'
      }
    }
    if ((await hash(`${previous}|${recordCore(record)}`)) !== record.hash) {
      return {
        ok: false,
        at: record.seq,
        why: 'record contents do not match its hash'
      }
    }
    previous = record.hash
  }
  return { ok: true, count: records.length, head: previous }
}

/** Verifies a copy with one record changed, to show what tampering does. */
export async function simulateTampering(records, hash) {
  const copy = structuredClone(records)
  const target = copy[Math.floor(copy.length / 2)]
  target.summary += ' (edited after the fact)'
  return { ...(await verifyChain(copy, hash)), simulated: true }
}
