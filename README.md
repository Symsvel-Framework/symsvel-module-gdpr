# GDPR

Protection des données personnelles, gestion des consentements et cycle de vie des comptes.

> Module en cours de développement. Le squelette v0.1.0 ne fournit pas de fonctionnalité opérationnelle. Ne pas activer en production.

Installation et maintenance via [SymSvel CLI](https://github.com/Symsvel-Framework/symsvel-cli). Ce dépôt n'est pas un projet autonome.

- [Architecture proposée](docs/adr/0001-architecture.md)
- [Documentation développeur](docs/dev/index.md)
- [Licence MIT](LICENSE)

Contributions : fork puis pull request vers dev, tests et documentation obligatoires. Seules les versions publiées par Symsvel-Framework sont officielles.

## Promotion stable décembre 2026 / December 2026 stable promotion

FR : la distribution stable utilise des contraintes Composer sémantiques pour les contrats qualifiés, sans dépendance de développement obligatoire. Les versions minimales de cette promotion sont : `module-settings: ^1.0.3`, `module-mails: ^1.1`. Le canal dev conserve son processus de qualification native. La CI de cette PR doit résoudre les tags réels avant merge ; aucun contournement de stabilité.

EN: the stable distribution uses semantic Composer constraints for qualified contracts, with no mandatory development dependency. The minimum versions for this promotion are listed above. The dev channel retains its native qualification process. This PR must pass CI against the actual tags before merge; no stability bypass.
