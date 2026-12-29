# Projets+

Retrouve tous tes projets, leurs échéances et les prochaines actions depuis le Pont. Ouvre une fiche pour suivre les jalons, les livrables et les tâches en liste ou en Kanban.

Plugin pour [SMART AIOS](https://github.com/thomrichard/aios-V2) développé par [Synoctia](https://github.com/Synoctia).

### [Nouveautés de la version 0.22.1](CHANGELOG.md)

Projets+ accepte désormais les correctifs d’Interface 1.3.x, dont 1.3.2. Pour mettre à jour une installation 0.22.0, utilise l’installateur fourni avec la nouvelle version. [Voir la procédure](PLUGIN.md).

Avec [Clients 0.2.0](https://github.com/Synoctia/aios-plugin-clients) ou plus récent, crée un projet depuis une fiche client et retrouve cette fiche sous le titre du projet. Les deux plugins restent utilisables séparément.

## Prérequis

- SMART AIOS V2 avec Interface stable 1.2.x (à partir de 1.2.1) ou 1.3.x
- Linux ou Windows 11 natif sur NTFS, avec Git, Python 3.10+ et Node.js 18+.
- Smarty est facultatif. Sous Windows, il détecte automatiquement l’application de bureau avec Codex.

## Installation

Choisis une seule méthode.

### Option 1 · Installation par ton agent IA

Depuis la racine de ton AIOS, envoie cette demande à ton agent.

> Installe le plugin Projets+ depuis https://github.com/Synoctia/aios-plugin-projet-plus en suivant les instructions du fichier PLUGIN.md.

L’agent référence le plugin dans le catalogue, l’installe et effectue les [vérifications](PLUGIN.md).

### Option 2 · Référencement manuel

Le fichier `plugins/catalogue.json` indique à SMART AIOS où trouver chaque plugin et quelles sont ses dépendances.

Ajoute cet objet au tableau `plugins` en conservant les autres entrées. Si `projet-plus` existe déjà, actualise son entrée sans la dupliquer.

```json
{
  "nom": "projet-plus",
  "titre": "Projets+",
  "description": "Créer, piloter, archiver et restaurer des projets depuis le Pont.",
  "poids": "111 Ko",
  "depot": "Synoctia/aios-plugin-projet-plus",
  "version": "0.22.1",
  "signes": [],
  "requiert": ["interface"]
}
```

Le catalogue contient désormais l’adresse du dépôt. Tu peux demander à ton agent d’installer le plugin par son nom.

> Installe le plugin projet-plus.

## Documentation

- [Guide d’utilisation](GUIDE.md)
- [Instructions techniques pour les agents](PLUGIN.md)
- [Historique des versions](CHANGELOG.md)

## Licence

[MIT](LICENSE) · Projets+ reprend le plugin Projets de Thomas Richard.
