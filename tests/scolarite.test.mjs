// Node 22 : node --experimental-strip-types --test tests/scolarite.test.mjs
// Cas fictifs : contrôle du calcul utilisé par les écrans et les PDF, sans base de données.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeLearnerFinance } from '../src/lib/types.ts';

const tarifs = {
  registrationFee: 5_000,
  annualTuitionFee: 350_000,
  tranche1Amount: 120_000,
  tranche2Amount: 120_000,
  tranche3Amount: 110_000,
};
const inscription = { paymentType: 'INSCRIPTION', amount: 5_000 };
const tranche1 = { paymentType: 'TRANCHE_1', amount: 120_000 };
const tranche2 = { paymentType: 'TRANCHE_2', amount: 120_000 };
const tranche3 = { paymentType: 'TRANCHE_3', amount: 110_000 };
const compte = (paiements, remise = 0) => computeLearnerFinance(
  { discountAmount: remise }, paiements, tarifs, { annualFee: tarifs.annualTuitionFee },
);

test('Les trois tranches couvrent la scolarité hors inscription', () => {
  const debut = compte([]);
  assert.equal(debut.totalDue, 355_000);
  assert.equal(debut.tranche1Target + debut.tranche2Target + debut.tranche3Target, 350_000);
  assert.equal(compte([inscription]).remainingDue, 350_000);
});

test('Après 125 000 FCFA, la première tranche est couverte malgré le solde annuel', () => {
  const situation = compte([inscription, tranche1]);
  assert.equal(situation.totalPaid, 125_000);
  assert.equal(situation.registrationDue - situation.registrationPaid, 0);
  assert.equal(situation.tranche1Target - situation.tranche1Covered, 0);
  assert.equal(situation.remainingDue, 230_000);
  // Ce solde ne permet pas de déduire un retard sans les dates des échéances.
});

test('Deux versements partiels de 40 000 et 80 000 FCFA soldent la première tranche', () => {
  const acompte = { ...tranche1, amount: 40_000 };
  const suite = { ...tranche1, amount: 80_000 };
  const situation = compte([inscription, acompte]);
  assert.equal(situation.tranche1Target - situation.tranche1Covered, 80_000);
  assert.equal(situation.remainingDue, 310_000);
  assert.deepEqual(compte([inscription, acompte, suite]), compte([inscription, tranche1]));
});

test('Une remise de 25 000 FCFA laisse 85 000 FCFA après deux tranches et l’inscription', () => {
  const situation = compte([inscription, tranche1, tranche2], 25_000);
  assert.equal(situation.totalDue, 330_000);
  assert.equal(situation.remainingDue, 85_000);
  assert.equal(situation.tranche3Target, 85_000);
});

test('Un règlement annuel et trois tranches aboutissent au même compte soldé', () => {
  const echelonne = compte([inscription, tranche1, tranche2, tranche3]);
  const comptant = compte([inscription, { paymentType: 'SCOLARITE_GLOBALE', amount: 350_000 }]);
  assert.deepEqual(echelonne, comptant);
  assert.equal(echelonne.totalPaid, 355_000);
  assert.equal(echelonne.remainingDue, 0);
  assert.equal(echelonne.paymentStatus, 'SOLDE');
});
