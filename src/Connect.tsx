import { useEffect, useState } from "react";
import { Field, Form, safe, download, demo } from "./ui";
import { db } from "./Settings";
import { provider, login, logout, api, Replica, type Info } from "./cloud";
import { backup, validate } from "./validate";
import { type Data, check } from "./model";
import { credential } from "./auth";
import { summary } from "./delta";
export function AccountSecurity() {
  const [factor, F] = useState(""),
    [qr, Q] = useState(""),
    [message, S] = useState("");
  const [enabled, E] = useState(false);
  useEffect(() => {
    provider()
      .then(({ client }) => E(!!client))
      .catch(() => {});
  }, []);
  if (!enabled) return null;
  return (
    <details>
      <summary>Account security</summary>
      <Form
        submit={async (f) => {
          await login("newPassword", "", f.password);
          S("Password updated");
        }}
      >
        <label>
          New password
          <input name="password" required minLength={10} type="password" />
        </label>
        <button>Set new password</button>
      </Form>
      <button
        onClick={async () => {
          try {
            const { client } = await provider();
            const result = await client!.auth.mfa.enroll({
              factorType: "totp",
            });
            if (result.error) throw result.error;
            F(result.data.id);
            Q(result.data.totp.qr_code);
          } catch (e) {
            safe(e);
          }
        }}
      >
        Add authenticator app
      </button>
      {qr && (
        <>
          <img width="200" src={qr} alt="Scan with your authenticator" />
          <Verify
            factor={factor}
            done={() => {
              Q("");
              S("Authenticator enabled");
            }}
          />
        </>
      )}
      <p>{message}</p>
    </details>
  );
}
function Verify({ factor, done }: { factor: string; done: () => void }) {
  return (
    <Form
      submit={async (f) => {
        const { client } = await provider();
        const result = await client!.auth.mfa.challengeAndVerify({
          factorId: factor,
          code: f.code,
        });
        if (result.error) throw result.error;
        done();
      }}
    >
      <Field title="Authenticator code" name="code" />
      <button>Verify</button>
    </Form>
  );
}
export function Connect({
  d,
  ready,
}: {
  d?: Data;
  ready: (data: Data) => void;
}) {
  const [factor, F] = useState("");
  const [status, S] = useState("Checking connection…"),
    [account, A] = useState<Info>(),
    [conf, C] = useState<Info>(),
    [mode, M] = useState("login"),
    [busy, B] = useState(false);
  async function checkAccount() {
    const { config, client } = await provider();
    C(config);
    if (client && (await client.auth.getSession()).data.session) {
      const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel();
      if (
        assurance.data?.nextLevel === "aal2" &&
        assurance.data.currentLevel !== "aal2"
      ) {
        const id = (await client.auth.mfa.listFactors()).data?.totp[0]?.id;
        if (id) {
          F(id);
          S("Verify your sign-in");
          return;
        }
      }
    }
    try {
      const a = await api("list");
      A(a);
      S("");
    } catch {
      S(
        config.local
          ? "Local development server"
          : "Sign in to connect your shop",
      );
    }
  }
  useEffect(() => {
    checkAccount().catch((e) => S(e.message));
  }, []);
  if (demo) return null;
  if (factor)
    return (
      <>
        <Verify
          factor={factor}
          done={() => {
            F("");
            checkAccount().catch(safe);
          }}
        />
        <button onClick={() => logout().catch(safe)}>Sign out</button>
      </>
    );
  return (
    <section>
      <h3>{d ? "Connect this shop" : "Open a cloud shop"}</h3>
      <p>{status}</p>
      {!account && conf && (
        <>
          <Form
            key={mode}
            submit={async (f) => {
              await login(mode, f.email, f.password, f.phone, f.otp);
              if (mode === "register" && !conf.local) {
                S("Check your email to verify your account.");
                M("login");
                return;
              }
              if (mode === "reset") {
                S(
                  "Open your recovery email on this device, then choose Set new password.",
                );
                return;
              }
              if (mode === "phone") {
                M("otp");
                return;
              }
              await checkAccount();
            }}
          >
            {mode === "phone" || mode === "otp" ? (
              <>
                <Field name="phone" title="Mobile including +91" />
                {mode === "otp" && <Field name="otp" title="SMS code" />}
              </>
            ) : (
              <>
                {mode !== "newPassword" && (
                  <Field name="email" type="email" title="Email" />
                )}
                {mode !== "reset" && (
                  <label>
                    Password · 10+ characters
                    <input
                      required
                      minLength={10}
                      name="password"
                      type="password"
                    />
                  </label>
                )}
              </>
            )}
            <button className="primary wide">
              {
                {
                  login: "Sign in",
                  register: "Register",
                  reset: "Send reset email",
                  newPassword: "Set password",
                  phone: "Send code",
                  otp: "Verify",
                }[mode]
              }
            </button>
          </Form>
          <div className="row">
            {mode !== "login" && (
              <button type="button" onClick={() => M("login")}>
                Back to sign in
              </button>
            )}
            {mode === "login" && (
              <>
                <button onClick={() => M("register")}>Create account</button>
                {!conf.local && (
                  <>
                    <button onClick={() => M("reset")}>Forgot password</button>
                    <button onClick={() => M("newPassword")}>
                      Set new password
                    </button>
                  </>
                )}
                {conf.phone && (
                  <button onClick={() => M("phone")}>Mobile sign-in</button>
                )}
              </>
            )}
          </div>
        </>
      )}
      {account && (
        <>
          <p>
            Cloud shops ·{" "}
            {account.shops.map((x: Info) => x.name).join(", ") || "None yet"}
          </p>
          {d ? (
            <>
              <p>
                {Object.entries(summary(d))
                  .map(([k, v]) => k + " " + v)
                  .join(" · ")}
              </p>
              <button
                disabled={busy}
                className="primary"
                onClick={async () => {
                  try {
                    B(true);
                    const data = validate(d);
                    download(
                      "Before-cloud.json",
                      JSON.stringify({ ...backup(data), demo: false }),
                    );
                    if (
                      confirm(
                        "Keep the backup. Upload this shop to your signed-in account? Existing cloud records cannot be overwritten.",
                      )
                    ) {
                      S("Uploading and checking records…");
                      ready(await new Replica(db).connect(data, account.actor));
                      location.reload();
                    } else S("Upload cancelled");
                  } catch (e) {
                    S("Upload stopped. Your records are still local.");
                    safe(e);
                  } finally {
                    B(false);
                  }
                }}
              >
                Back up and connect
              </button>
            </>
          ) : account.shops.length ? (
            <Form
              submit={async (f) => {
                check(!(await db.owner()), "This device already has a shop");
                const owner = await credential(f.pin, f.confirm, f.shop);
                ready(
                  await new Replica(db).download(f.shop, account.actor, owner),
                );
              }}
            >
              <label>
                Shop
                <select name="shop">
                  {account.shops.map((x: Info) => (
                    <option key={x.shop_id} value={x.shop_id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
              <Field title="Device passcode" type="password" name="pin" />
              <Field title="Confirm passcode" type="password" name="confirm" />
              <button className="primary">Open shop</button>
            </Form>
          ) : (
            <p>Set up your dairy first. Then open More → Sync Centre.</p>
          )}
          <AccountSecurity />
          <button onClick={() => logout().catch(safe)}>Sign out</button>
        </>
      )}
    </section>
  );
}
