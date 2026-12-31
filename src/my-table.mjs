import { whoPays } from './usage.mjs';

/**
 * How someone can use each AI right now, from what is on this computer: 'plan' (signed in, no extra charge), 'key' (paid per
 * question), 'resting' (at its limit for now), 'signin' (its app is here, but nobody is signed in) or 'none'.
 */
export function accessTo(providers = {}) {
  const how = (p = {}) => {
    const resting = Boolean(p.cooldownUntil || p.planQuota?.backAtIso);
    if (p.billingType === 'plan' && p.cliSignedIn) return resting ? 'resting' : 'plan';
    if (p.ready && (p.apiAvailable || !p.billingType || p.billingType === 'api')) return 'key';
    if (p.cliAvailable && !p.cliSignedIn) return 'signin';
    return resting ? 'resting' : 'none';
  };
  return Object.fromEntries(['claude', 'codex', 'gemini', 'grok', 'openrouter'].map((id) => [id, how(providers[id])]));
}

/**
 * Different models that one plan covers, starting with the one its app picks by itself. Left out are older ones, ones that
 * cost credits, and Fable, which uses up a plan faster. An app that has not named its models yet answers with its own pick.
 */
export function modelsOnPlan(id, info = {}) {
  const app = `${id}-cli`;
  const covered = (info.planModels || []).filter((m) => !m.older && !/fable/i.test(m.id) && whoPays(`${app}:${m.id}`, id, info) === 'plan');
  const others = covered.filter((m) => ![m.id, m.also].includes(info.usualModel)).map((m) => `${app}:${m.id}`);
  return info.usualModel || !others.length ? [app, ...others] : others;
}
