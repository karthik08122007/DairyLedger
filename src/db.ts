import { diff, type Op, type Binding } from "./delta";
import Dexie from "dexie";
import { erasePlan } from "./erase";
import { type Data, schema, check, uid, now, audit } from "./model";
import { verify, type Owner } from "./auth";
import { checkBalances } from "./health";
import { validate } from "./validate";
export { validate, backup, backupFile, unpack } from "./validate";
const keys = Object.keys(schema.shape) as (keyof Data)[];
export const stores = Object.fromEntries(
  keys.map((k) => [k, "id,shop_id,customer,no,date,sale,product,archived,ref"]),
);
export class Repository extends Dexie {
  revision = -1;
  constructor(name: string) {
    super(name);
    this.version(4).stores({ erased: "[shop+id],shop" });
    this.version(3).stores({
      cloud: "shop",
      pending: "++seq,&id,shop",
      reviews: "++seq",
      migration: "shop",
    });
    this.version(1).stores({ ...stores, owners: "id" });
    this.version(2)
      .stores({
        sales: "id,shop_id,date,customer,[customer+date]",
        payments: "id,shop_id,date,customer,[customer+date]",
      })
      .upgrade((tx) =>
        tx.table("owners").toCollection().modify({ revision: 0 }),
      );
  }
  owner() {
    return this.table<Owner>("owners").toCollection().first();
  }
  async unlock(pin: string) {
    const o = (await this.owner())!,
      ok = await verify(o, pin);
    await this.transaction("rw", this.table("owners"), async () => {
      const current = (await this.owner())!;
      check(
        current.hash === o.hash && current.until <= Date.now(),
        "Retry later",
      );
      const attempts = ok ? 0 : current.attempts + 1;
      await this.table("owners").update(o.id, {
        attempts,
        until: attempts >= 5 ? Date.now() + 60000 : 0,
      });
    });
    check(ok, "Incorrect passcode");
  }
  async read(trackRevision = true) {
    return this.transaction("r", this.tables, async () => {
      const o = await this.owner();
      if (trackRevision) this.revision = o?.revision ?? -1;
      if (!o) return;
      return Object.fromEntries(
        await Promise.all(
          keys.map(async (k) => [
            k,
            await this.table(k)
              .orderBy(":id")
              .toArray()
              .then((rows) => rows.sort((a, b) => a.seq - b.seq)),
          ]),
        ),
      ) as Data;
    });
  }
  private async scrubReviews(id: string) {
    await this.table("reviews")
      .toCollection()
      .modify((review) => {
        const old = erasePlan(review.data, id);
        for (const op of review.operations) old.collect(op.patch);
        review.data = old.cleaned();
        for (const op of review.operations) op.patch = old.prune(op.patch);
      });
  }
  async forget(
    d: Data,
    targets: string[],
    revision: number,
    binding?: Binding,
    cursor?: number,
  ) {
    const shop = d.shops[0].id;
    await this.transaction("rw", this.tables, async () => {
      const owner = await this.owner(),
        current = await this.table<Binding>("cloud").get(shop);
      check(
        owner?.id === shop &&
          owner.revision === revision &&
          current?.actor === binding?.actor &&
          current?.epoch === binding?.epoch &&
          current?.cursor === binding?.cursor,
        "Records changed. Reload and sync again.",
      );
      let data = validate(await this.read(false));
      const previous = data;
      for (const id of targets) {
        const plan = erasePlan(data, id);
        if (!binding || cursor !== undefined)
          check(plan.c?.archived, "Archive this customer first");
        const pending = await this.table<Op>("pending").toArray();
        for (const op of pending) plan.collect(op.patch);
        await this.table("pending")
          .toCollection()
          .modify((op) => {
            op.patch = plan.prune(op.patch);
          });
        await this.scrubReviews(id);
        data = plan.cleaned();
        await this.table("erased").put({ shop, id });
      }
      await this.table("migration").delete(shop);
      for (const k of keys) {
        if (data[k].length === previous[k].length) continue;
        await this.table(k).clear();
        await this.table(k).bulkAdd(data[k].map((r, seq) => ({ ...r, seq })));
      }
      if (current)
        await this.table("cloud").update(shop, {
          cursor: cursor ?? current.cursor,
          erased: [...new Set([...(current.erased || []), ...targets])],
          last: now(),
        });
      await this.table("owners").update(shop, { revision: revision + 1 });
    });
    this.revision++;
  }
  // A confirmation for our own operations only advances the cursor and queue.
  async acknowledge(
    previous: Binding,
    next: Binding,
    ack: string[],
    revision: number,
  ) {
    await this.transaction(
      "rw",
      [this.table("owners"), this.table("cloud"), this.table("pending")],
      async () => {
        const owner = await this.owner(),
          bound = await this.table<Binding>("cloud").get(previous.shop);
        check(
          owner?.id === previous.shop &&
            owner.revision === revision &&
            bound?.actor === previous.actor &&
            bound.device === previous.device &&
            bound.epoch === previous.epoch &&
            bound.cursor === previous.cursor,
          "Records changed. Sync again.",
        );
        if (ack.length)
          await this.table("pending").where("id").anyOf(ack).delete();
        await this.table("cloud").put(next);
      },
    );
  }
  async save(
    d: Data,
    action: string,
    owner?: Owner,
    before?: Data,
    remote?: {
      binding: Binding;
      ack: string[];
      revision: number;
      review?: boolean;
    },
  ) {
    if (!remote) audit(d, action);
    if (before && !remote) checkBalances(d, before);
    const data = before ? d : validate(d),
      revision = remote?.revision ?? this.revision;
    // Financial history is append-only. Compare only stores permitting edits.
    const editable = new Set([
      "settings",
      "shops",
      "customers",
      "serial_assignments",
    ]);
    await this.transaction("rw", this.tables, async () => {
      const prev = await this.owner();
      const binding = await this.table<Binding>("cloud").toCollection().first();
      if (!before) {
        const erased = new Set(
          (
            await this.table("erased")
              .where("shop")
              .equals(d.shops[0].id)
              .toArray()
          ).map((x) => x.id),
        );
        check(
          !data.customers.some((c) => erased.has(c.id)),
          "This backup contains a permanently deleted customer.",
        );
      }
      if (remote) {
        check(
          !binding ||
            (binding.shop === remote.binding.shop &&
              binding.actor === remote.binding.actor),
          "Linked to another account",
        );
        if (remote.review) {
          await this.table("reviews").add({
            data: await this.read(false),
            operations: await this.table("pending").toArray(),
            at: now(),
          });
          await this.table("pending").clear();
        }
        await this.table("cloud").put(remote.binding);
        await this.table("migration").delete(remote.binding.shop);
        for (const id of remote.binding.erased || []) {
          if (remote.review) await this.scrubReviews(id);
          await this.table("erased").put({ shop: remote.binding.shop, id });
        }
        await this.table("pending").where("id").anyOf(remote.ack).delete();
      } else if (binding) {
        check(
          before && binding.shop === d.shops[0].id,
          "Connected shop. Restore from Sync Centre.",
        );
        const op: Op = {
          id: uid(),
          shop: binding.shop,
          actor: binding.actor,
          device: binding.device,
          base: binding.cursor,
          action,
          at: now(),
          patch: diff(before, d),
          tries: 0,
        };
        await this.table("pending").add(op);
      }
      check(
        (prev?.revision ?? -1) === revision,
        "Data changed in another window. Reload first.",
      );
      for (const k of keys) {
        const t = this.table(k);
        if (!before) await t.clear();
        const start = before && !editable.has(k) ? before[k].length : 0;
        const rows = data[k]
          .slice(start)
          .map((r, j) => ({ ...r, seq: j + start }))
          .filter(
            (r, i) =>
              !before ||
              start > 0 ||
              JSON.stringify(before[k][i]) !== JSON.stringify(data[k][i]),
          );
        if (before && rows.length) {
          schema.shape[k].parse(editable.has(k) ? data[k] : rows);
          check(
            rows.every((r) => r.shop_id === d.shops[0].id),
            "Shop mismatch",
          );
        }
        if (rows.length) {
          if (editable.has(k)) await t.bulkPut(rows);
          else await t.bulkAdd(rows);
        }
      }
      const id = d.shops[0].id;
      await this.table("owners").clear();
      await this.table("owners").put({
        ...(owner || prev),
        id,
        shop_id: id,
        revision: revision + 1,
        session: uid(),
      });
    });
    this.revision++;
    return data;
  }
}
