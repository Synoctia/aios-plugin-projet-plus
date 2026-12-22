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
