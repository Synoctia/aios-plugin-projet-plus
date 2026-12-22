---
name: projet-plus
description: Créer, piloter, archiver et restaurer des projets depuis le Pont.
contrat: 1
requiert: [interface]
menu: Projets+
icone: <path d="M3 4h14M3 10h14M3 16h14"/><circle cx="7" cy="4" r="2"/><circle cx="13" cy="10" r="2"/><circle cx="8" cy="16" r="2"/>
---
# Projets+

Version 0.15.0 de Synoctia pour SMART AIOS V2. L’entrée du menu et Pont donnent accès aux cinq vues. Projets+ crée des fiches et y enregistre les jalons et les tâches. Les projets clos ou abandonnés restent à leur emplacement et passent en lecture seule jusqu’à leur restauration. Il utilise les services locaux d’Interface pour les commentaires du Bureau et la validation des livrables dans l’Outbox. Le verrou s’applique à chaque projet dans Projets+ et Smarty.

La recherche inclut les archives. Le paquet fournit la skill facultative `creer-projet` dans `skills/creer-projet`. L’installateur du kit Linux la rend accessible par un lien depuis le répertoire des skills de cet AIOS. Elle utilise le service local de création sans dépendre de Smarty.

Voir [le guide](README.md) pour le périmètre, la gestion des conflits et le retour à la version précédente. La discussion facultative sur chaque projet utilise le plugin Smarty.

## Brancher

Vérifie qu’Interface 1.2.1 est disponible. Laisse l’entrée officielle `projets` intacte. Smarty est facultatif.

1. Sauvegarde l’AIOS et son catalogue. Pour cette version Linux, suis le guide `INSTALLATION.md` du kit P2-A fourni séparément. Arrête Interface avant toute modification des plugins. Utilise la commande `installer` du kit pour activer Projets+ et lier la skill `creer-projet`. Lance ensuite `verifier` depuis le kit.
2. **Modifie `plugins/catalogue.json`** à la racine de l’AIOS pour référencer Projets+. Ajoute l’objet ci-dessous dans le tableau `plugins`. Si le même `nom` existe déjà, contrôle le dépôt et actualise cette entrée sans la dupliquer. Conserve les autres entrées et les réglages locaux.

```json
{
  "nom": "projet-plus",
  "titre": "Projets+",
  "description": "Créer, piloter, archiver et restaurer des projets depuis le Pont.",
  "poids": "89 Ko",
  "depot": "Synoctia/aios-plugin-projet-plus",
  "version": "0.15.0",
  "signes": [],
  "requiert": [
    "interface"
  ]
}
```

3. Depuis la racine de l’AIOS, lance `python3 systeme/scripts/plugins.py liste`. Vérifie que `projet-plus` apparaît une seule fois avec la mention « branché, version 0.15.0 ». Après redémarrage d’Interface, vérifie que les projets existants s’ouvrent en lecture seule lors de la première installation.

Le catalogue sert au référencement. Le kit gère aussi l’activation locale, les empreintes des fichiers et les sauvegardes. Pour ce pilote, utilise le kit pour les mises à jour et le retrait. Une mise à jour générale via `plugins.py maj` pourrait remplacer le code sans synchroniser l’activation. Cible les autres plugins individuellement. En cas de retrait définitif, enlève uniquement l’entrée `projet-plus` du tableau.
