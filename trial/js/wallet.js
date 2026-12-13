'use strict';
/* Trial credit ledger. Shared by the browser and the node test.
   There is no server wallet: the balance lives in localStorage. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.TrialWallet = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const STARTING_CREDITS = 30;
  const COSTS = {
    unlock_card: 2,
    unlock_photos: 1,
    research_round: 5
  };

  function storageKey(inviteId) {
    return 'rootsTrial.v1.' + inviteId + '.ledger';
  }

  function emptyLedger(inviteId, now) {
    const at = now || new Date().toISOString();
    return {
      invite_id: inviteId,
      balance: STARTING_CREDITS,
      entries: [{
        at: at,
        delta: STARTING_CREDITS,
        reason: 'trial_grant',
        ref: '',
        balance_after: STARTING_CREDITS
      }],
      unlocked_cards: [],
      unlocked_photos: [],
      research_rounds: []
    };
  }

  function listKey(action) {
    if (action === 'unlock_card') return 'unlocked_cards';
    if (action === 'unlock_photos') return 'unlocked_photos';
    if (action === 'research_round') return 'research_rounds';
    return '';
  }

  function spend(ledger, input) {
    const action = input && input.action;
    const id = input && input.id != null ? String(input.id) : '';
    const cost = COSTS[action];
    const balance = ledger && typeof ledger.balance === 'number' ? ledger.balance : NaN;
    if (!cost) {
      return { ok: false, error: 'unknown_action', ledger: ledger, cost: 0, balance: balance };
    }
    if (!id || id.length > 80) {
      return { ok: false, error: 'missing_id', ledger: ledger, cost: cost, balance: balance };
    }
    const key = listKey(action);
    const have = ledger && Array.isArray(ledger[key]) ? ledger[key] : [];
    if (have.indexOf(id) !== -1) {
      return { ok: true, already: true, ledger: ledger, cost: 0, balance: balance };
    }
    if (!Number.isFinite(balance) || balance < cost) {
      const haveBalance = Number.isFinite(balance) ? balance : 0;
      return {
        ok: false,
        error: 'insufficient_credits',
        shortfall: cost - haveBalance,
        cost: cost,
        balance: haveBalance,
        ledger: ledger
      };
    }
    const nextBalance = balance - cost;
    const next = {
      invite_id: ledger.invite_id,
      balance: nextBalance,
      entries: ledger.entries.concat([{
        at: (input && input.now) || new Date().toISOString(),
        delta: -cost,
        reason: action,
        ref: id,
        balance_after: nextBalance
      }]),
      unlocked_cards: ledger.unlocked_cards.concat(action === 'unlock_card' ? [id] : []),
      unlocked_photos: ledger.unlocked_photos.concat(action === 'unlock_photos' ? [id] : []),
      research_rounds: ledger.research_rounds.concat(action === 'research_round' ? [id] : [])
    };
    return { ok: true, already: false, ledger: next, cost: cost, balance: nextBalance };
  }

  function bookAvailable(completionPct) {
    return Number(completionPct) >= 80;
  }

  function hasFullCard(person) {
    if (!person || typeof person !== 'object') return false;
    if (typeof person.bio === 'string' && person.bio.trim()) return true;
    if (Array.isArray(person.facts) && person.facts.some(function (f) {
      return f && String(f.v || f.value || '').trim();
    })) return true;
    return false;
  }

  return {
    STARTING_CREDITS: STARTING_CREDITS,
    COSTS: COSTS,
    storageKey: storageKey,
    emptyLedger: emptyLedger,
    spend: spend,
    bookAvailable: bookAvailable,
    hasFullCard: hasFullCard
  };
});
