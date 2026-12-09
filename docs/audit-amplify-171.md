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

### Réévaluation du 2026-12-07 (`main` @ `fae4162`)

- `npm ci` puis `npm audit --json` : 38 high, 0 critical. Gate `security-audit-gate.mjs` : 8 exceptions actives, 0 bloquant, échéance `2027-02-15`.
- Versions installées égales aux dernières versions npm pour les 8 packages Amplify directs (`backend` 1.25.1, `backend-cli` 1.10.1, `backend-data` 1.9.0, `backend-auth` 1.10.1, `backend-function` 1.19.0, `backend-storage` 1.6.0, `data-construct` 1.17.10, `graphql-api-construct` 1.22.5).
- Racines high/critical directes :
  - `zod` < 4.6.6, advisory `1243066` (GHSA-mrhx-c7xc-m3w5). Correctif uniquement en 4.6.6. Les dernières versions Amplify dépendent de zod 3.x (`^3.22.2` dans `data-construct` et `graphql-api-construct`, `3.25.17` épinglé dans `backend-cli`).
  - `@graphql-tools/utils`, advisories `1241230` (GHSA-7mx3-vvmw-hjmv, corrigé en 12.0.1) et `1242879` (GHSA-c4qx-w738-7hr3, corrigé en 12.0.2). `npm audit` renvoie `fixAvailable=false`. Les consommateurs sont en `^6`, `^7`, `^9` ou `^11`, donc le correctif est un saut majeur non validé.
- `.github/dependabot.yml` ne contient aucun `ignore` : rien à retirer de ce côté.
- Décision : les exceptions restent actives. Aucune mise à niveau compatible n'est disponible ; l'issue #171 reste ouverte jusqu'à retrait effectif des advisories, ou renouvellement justifié avant le `2027-02-15`.

## 4. Risques et suivi

- Les vulnérabilités proviennent principalement de dépendances transitives Amplify (zod, graphql-tools, handlebars).
- Forcer des overrides majeurs (ex: zod 4.x) sans validation Amplify peut casser la chaîne de build/synthèse.
- L'issue `#171` reste un suivi actif : sa clôture doit attendre des mises à niveau compatibles et la suppression effective des exceptions et des ignores Dependabot concernés. Un renouvellement approuvé ne corrige pas la vulnérabilité.
