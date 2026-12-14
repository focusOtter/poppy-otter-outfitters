import type { Metadata } from "next";
import Link from "next/link";
import styles from "./story.module.css";

export const metadata: Metadata = {
  title: "Why Poppy? | Otter Outfitters",
  description: "See how a store can verify a personal agent, ask for permission at the right moment, and show who did what."
};

export default function WhyPoppyPage() {
  return (
    <article className={styles.story}>
      <header className={styles.intro}>
        <p className={styles.eyebrow}>Personal Agent Protocol</p>
        <h1 className="text-balance">Your agent shops.<br />You stay in charge.</h1>
        <p>What if you could ask an agent to find a dry bag and order it without handing over your store login?</p>
      </header>

      <section className={styles.before} aria-labelledby="before-heading">
        <h2 id="before-heading">Before Poppy</h2>
        <p>
          Agents often worked around sites that weren&apos;t built for them: share a password or a browser session cookie,
          hand over a long-lived API key, or scrape and click through the site as if they were you.
        </p>
        <p>
          To the store, those actions could look just like yours. Access was often all or nothing, and taking it back
          could mean changing a password or rotating a key. Some sites blocked automated traffic outright.
        </p>
      </section>

      <section aria-labelledby="changes-heading">
        <p className={styles.eyebrow}>With Poppy</p>
        <h2 id="changes-heading">Follow a shopping trip</h2>
        <ol className={styles.steps}>
          <li>
            <h3>The store can verify the agent</h3>
            <p>
              The agent publishes its Client ID Metadata Document (CIMD) and public key. It signs requests with a
              Poppy Session proof that the Carts API verifies. It doesn&apos;t borrow your password or session cookie.
            </p>
          </li>
          <li>
            <h3>You approve the next action</h3>
            <p>
              The agent can browse the public catalog and, when guest carts are enabled, fill its cart before you sign
              in. Otherwise, Auth0 asks you to approve <code>cart:write</code> first. Checkout always requires your
              approval for <code>orders:write</code>.
            </p>
          </li>
          <li>
            <h3>You can see who did what</h3>
            <p>
              The API checks the Poppy Session against the approved access token. The receipt says <strong>Placed by
              agent</strong>, and Activity separates <strong>Personal agent</strong> actions from <strong>You</strong>.
            </p>
          </li>
          <li>
            <h3>You can disconnect the agent</h3>
            <p>
              Use <Link href="/agents">Agents</Link> to end its session with this store. The API rejects later use of
              that session; this doesn&apos;t sign you out of Auth0 or revoke all OAuth tokens.
            </p>
          </li>
        </ol>
      </section>

      <aside className={styles.pending} aria-labelledby="guest-carts-heading">
        <h2 id="guest-carts-heading">Guest carts and attribution</h2>
        <p>
          <strong>Guest carts:</strong> When enabled, an agent can fill its cart before you sign in. Its cart follows the
          same shopping session when you approve checkout.
          <br /><strong>Agent attribution:</strong> Activity uses the verified token’s <code>act</code> claim when
          present and the verified Poppy Session for the direct flow without one.
        </p>
      </aside>

      <section className={styles.cta} aria-labelledby="see-it-work-heading">
        <h2 id="see-it-work-heading">See it work</h2>
        <p>Browse the gear, then sign in to see what the agent did and what you did.</p>
        <div className={styles.actions}>
          <Link href="/#catalog-heading" className="btn btn-primary">Browse the catalog</Link>
          <Link href="/activity" className="btn btn-ghost">Open Activity</Link>
        </div>
      </section>
    </article>
  );
}
