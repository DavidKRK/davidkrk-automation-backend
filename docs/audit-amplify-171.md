# Audit des exceptions `npm audit` Amplify (réf. #171)

Ce document mélangeait des constats historiques et l'état actuel du dépôt. Cette version les sépare explicitement.

## 1. Périmètre historique (snapshot 2026-10-30)

- Source historique rapportée : audit `npm audit --json` exécuté le 2026-10-30 sur la branche PR #198. Le commit `9bc977aac4e7d0e583181494c9937184c3049773` contient les listes initialement documentées, mais la révision exacte auditée et le rapport JSON ne sont pas établis ici. Ces listes ne constituent donc pas une preuve indépendante de l'audit.
- Policy utilisée: `.github/scripts/security-audit-gate.mjs` + `getHighSeverityAdvisoryIds` de `.github/scripts/security-exception-config.mjs`.
- Listes historiques déclarées : les advisories attendus pour `@aws-amplify/backend`, `@aws-amplify/backend-cli` et `@aws-amplify/backend-data` incluaient `1241677` et `1242173` en plus de `1241230`, `1242879`, `1243066`.

## 2. Modifications historiques de cette PR

Avant l'intégration de `main`, la modification sur `.github/security/audit-exceptions.json` était:

- aligner les listes d'avis de `@aws-amplify/backend`, `@aws-amplify/backend-cli` et `@aws-amplify/backend-data` sur:
  - `1241230`, `1241677`, `1242173`, `1242879`, `1243066`
- conserver les cinq autres exceptions Amplify sur `1243066`
- conserver l'échéance au `2026-11-15` (pas de prolongation dans cette PR)

Le test `.github/scripts/security-exception-config.test.mjs` avait été aligné sur ces mêmes listes. Après l'intégration de `main`, les exceptions et le test correspondent à la réévaluation décrite ci-dessous : le diff actuel de la PR porte uniquement sur ce document.

## 3. État actuel de la branche (après évolutions ultérieures)

Cet état ne doit pas être confondu avec le snapshot du 2026-10-30.

- `package-lock.json` livré résout notamment:
  - `@aws-amplify/backend` en `1.25.1`
  - `@aws-amplify/backend-cli` en `1.10.0`
  - `@aws-amplify/backend-data` en `1.9.0`
- En exécution CI du `security-audit-gate` avant l'intégration de `main` (run 45028884060), les exceptions datées `2026-11-15` étaient expirées à la date d'exécution:
  - `Exceptions actives: 0`
  - `Bloquantes: 8`
- La réévaluation du 2026-12-01 sur `main` a prolongé les exceptions jusqu'au `2027-02-15` et retenu les avis `1241230`, `1242879`, `1243066` pour les trois packages ci-dessus. Le contrôle exige une correspondance exacte avec l'audit courant.

Conclusion: le résultat historique ne permet pas de conclure que le gate est passant après l'intégration de `main`; il dépend de l'audit courant.

## 4. Risques et suivi

- Les vulnérabilités proviennent principalement de dépendances transitives Amplify (zod, graphql-tools, handlebars).
- Forcer des overrides majeurs (ex: zod 4.x) sans validation Amplify peut casser la chaîne de build/synthèse.
- L'issue `#171` reste un suivi actif : sa clôture doit attendre des mises à niveau compatibles et la suppression effective des exceptions et des ignores Dependabot concernés. Un renouvellement approuvé ne corrige pas la vulnérabilité.
