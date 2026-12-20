import { useContext, useState, useRef } from "react";
import { CloudContext } from "./CloudUI";
import { db } from "./Settings";
import { check, balance, uid, type Customer } from "./model";
import { demo, label, download, useApp } from "./ui";
import { backup, validate } from "./validate";
import { api, Replica } from "./cloud";

export function DeleteLedger({ customer }: { customer: Customer }) {
  const { d, r } = useApp(),
    { exclusive, binding: linked } = useContext(CloudContext);
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  if (!customer.archived) return null;
  const { id, shop_id: shop } = customer,
    amount = r.bal(id);
  const name = label(customer);
  async function submit(form: HTMLFormElement) {
    if (busy) return;
    const pin = String(new FormData(form).get("passcode"));
    form.reset();
    setBusy(true);
    setError("");
    try {
      await db.unlock(pin);
      await exclusive(async () => {
        const revision = db.revision;
        const { binding, pending } = await new Replica(db).state();
        check(!pending, "Sync your pending entries before deleting.");
        check(
          !binding || navigator.onLine,
          "Connect to the internet and sync before deleting.",
        );
        check(
          (await db.owner())?.revision === revision,
          "Records changed. Reload and review this customer.",
        );
        check(
          (await db.table("customers").get(id))?.archived,
          "Archive this customer first.",
        );
        if (
          !confirm(
            "Permanently delete " +
              name +
              "?\n" +
              balance(amount) +
              "\nAll purchases, payments and bills for this customer will be erased. This cannot be undone.",
          )
        )
          return;
        let cursor: number | undefined;
        if (binding) {
          check(binding.shop === shop, "Wrong shop");
          const result = await api("eraseLedger", shop, {
            id,
            balance: amount,
            actor: binding.actor,
            epoch: binding.epoch,
            cursor: binding.cursor,
            confirm: "DELETE",
          });
          check(
            result.deleted === id && result.cursor === binding.cursor + 1,
            "Check Sync Centre before retrying.",
          );
          cursor = result.cursor;
        }
        try {
          await db.forget(d, [id], revision, binding, cursor);
        } catch (e) {
          if (!binding) throw e;
          alert(
            "Deleted from the cloud. Reopen and sync this device to finish.",
          );
          location.reload();
          return;
        }
        localStorage.setItem("dairy-erased", uid());
        alert("Ledger permanently deleted. Unlock to continue.");
        location.reload();
      });
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Deletion failed. Check Sync Centre.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className="danger"
        onClick={() => {
          setError("");
          dialog.current?.showModal();
        }}
      >
        Delete Permanently
      </button>
      <dialog
        className="erase-ledger"
        ref={dialog}
        aria-label="Permanently delete ledger"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => dialog.current?.querySelector("form")?.reset()}
      >
        <h2>Delete ledger?</h2>
        <h3>{name}</h3>
        <p className={amount ? "danger" : ""}>
          <strong>{balance(amount)}</strong>{" "}
          {amount > 0
            ? "You will lose the record of what this customer owes."
            : amount < 0
              ? "You will lose the record of this customer’s advance."
              : ""}
        </p>
        <p>
          This permanently removes purchases, payments, bills and complaints.
          Shop totals will change.
        </p>
        {linked && (
          <p>
            Sync all devices first. This also erases this ledger from cloud
            backups and removes unsynced entries on other devices when they
            reconnect.
          </p>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            download(
              "Before-deletion-" + customer.no + ".json",
              JSON.stringify({ ...backup(validate(d)), demo }),
            )
          }
        >
          Download shop backup
        </button>
        <p>Optional. Keep this copy private.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit(e.currentTarget);
          }}
        >
          <label>
            Owner passcode
            <input
              name="passcode"
              type="password"
              autoComplete="off"
              required
              disabled={busy}
            />
          </label>
          {error && (
            <p className="danger" role="alert">
              {error}
            </p>
          )}
          <div className="row">
            <button
              type="button"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              Cancel
            </button>
            <button className="danger" disabled={busy}>
              {busy ? "Checking…" : "Continue to confirmation"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
