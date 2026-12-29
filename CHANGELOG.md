# Historique de Projets+

## 0.22.1 · 29 décembre 2026

- L’installateur accepte les correctifs stables des branches Interface 1.2.x à partir de 1.2.1 et 1.3.x. Il vérifie que le socle et Interface prennent en charge le contrat 1.
- Avec Interface 1.3.1 ou 1.3.2, utilise l’installateur de Projets+ 0.22.1 pour mettre à jour une installation 0.22.0.
- Sous Windows, le retour à Projets+ 0.22.0 avec Smarty 0.10.1 reste autorisé.

## 0.22.0 · 24 décembre 2026

- Prise en charge d’Interface 1.2.1 et 1.3.0.
- Accès à la fiche client depuis le projet. Choix facultatif du client à la création et ouverture du formulaire depuis Clients.
- Depuis Clients 0.2.0, le domaine du carnet est présélectionné quand il est disponible. Tu peux le changer avant de créer le projet.
- Les associations restent dans le carnet. Aucun changement de format des projets.

## 0.21.0 · 23 décembre 2026

- **Modifier la fiche** ouvre l’éditeur natif d’Interface depuis **À examiner** et **Documents**. À la fermeture, Projets+ actualise le livrable et conserve ta position.
- Le livrable reste **À valider** dans l’Outbox jusqu’à ta confirmation. Les projets verrouillés ou archivés restent en lecture seule.

## 0.20.0 · 22 décembre 2026

- Projets+ s’ouvre sur « Tous les projets ». La synthèse affiche le statut, l’avancement, la prochaine action et l’échéance de chaque projet en cours. Les archives restent séparées.
- Chaque ligne ouvre la fiche. Le retour à la synthèse conserve la recherche et les filtres.

## 0.19.1 · 22 décembre 2026

- Le statut des projets verrouillés reste cliquable. Après confirmation de l’activation de l’édition, le choix du statut s’ouvre directement. Les archives et les fiches incompatibles gardent leurs protections.

## 0.19.0 · 22 décembre 2026

- La version active s’affiche à côté du titre Projets+.
- Vue Kanban par projet dans « Jalons et tâches ». Déplacement à la souris ou par menu, état « En cours » persistant et annulation. Smarty reste facultatif.

## 0.18.3 · 22 décembre 2026

- La skill `creer-projet` propose des choix argumentés quand le projet manque de précisions. Elle demande une validation distincte du plan avant de créer la fiche.

## 0.18.2 · 22 décembre 2026

- Une sous-section de notes ou de liens après les tâches transversales ne bloque plus l’édition de la fiche. Les nouvelles tâches s’insèrent avant ces notes.
- Les cases à cocher non reconnues continuent de bloquer l’édition par précaution.

## 0.18.1 · 22 décembre 2026

- Affichage du diagnostic de Smarty dans le dialogue et contrôle préalable à l’installation sous Windows.
- Mise à jour et restauration possibles depuis le couple Projets+ 0.18.0 et Smarty 0.10.0.

## 0.18.0 · 22 décembre 2026

- Activation facultative de Smarty 0.10.0 sur Windows 11 avec Codex natif. Claude Code reste réservé à Linux.
- Contrôle des droits NTFS du dossier privé de Smarty et de ses registres. Les restaurations incompatibles sous Windows sont refusées avant écriture.

## 0.17.1 · 22 décembre 2026

- Sous Windows, l’activation accepte la fin de ligne CRLF que le catalogue du socle écrit dans `VERSION`. Tous les autres fichiers restent vérifiés octet par octet.

## 0.17.0 · 22 décembre 2026

- Projets+ fonctionne sous Windows 11 natif sur NTFS avec un compte standard. Smarty reste disponible sous Linux.
- L’installateur vérifie les droits locaux et relie la skill de création par une jonction sous Windows.
- Les empreintes restent stables avec la conversion des fins de ligne de Git. Les noms réservés de Windows sont refusés à la création sur les deux plateformes.

## 0.16.0 · 22 décembre 2026

- Installation depuis GitHub, avec ou sans Smarty. Référencement automatique dans le catalogue et activation de la skill.
- Sauvegarde, mise à jour, restauration et retrait depuis le même installateur Linux.
- README centré sur l’installation et [guide d’utilisation](GUIDE.md) avec un exemple facultatif.

## 0.15.0 · 22 décembre 2026

- Activation locale par instance Linux et skill connectée au port configuré.
- Lecture seule initiale pour les projets existants. Verrous préservés hors du code.
- Kit de mise à jour et de retrait avec Smarty 0.8.0 facultatif.

## 0.14.0 · 22 décembre 2026

- Recherche dans les projets et les archives, avec filtres par domaine et statut sur ordinateur et mobile.
- Skill facultative `creer-projet` pour préparer les jalons et les tâches depuis des notes, puis créer la fiche après accord. Un changement du plan impose un nouvel aperçu.
- Installation et contrôle du lien de la skill. Vérification du cycle des deux plugins sur des copies du lab Linux.

## 0.13.1 · 22 décembre 2026

- Lecture seule des archives dans Projets+ et Smarty 0.7.1. La discussion et la consultation restent disponibles. Restauration avec confirmation, sans perdre les tâches ni contourner un verrou manuel.
- À la création, l’objectif précède la première tâche. Les domaines Numérique et Opérations retrouvent leurs accents à l’écran.

## 0.13.0 · 22 décembre 2026

- Création d’un projet depuis le Pont, avec une première tâche, les domaines du workspace et une protection contre les doublons.
- Archives repliables pour les projets clos ou abandonnés. Restauration depuis la fiche et sélection sur mobile. Aucun déplacement de fichier.
- Essais de création et de restauration sur copie isolée, avec et sans projet visible.

## 0.12.0 · 22 décembre 2026

- Propositions groupées par agent et numérotées par demande, discussion d’origine partagée, comparaison automatique et indications de recoupement.
- Avec Smarty 0.7.0, propositions pour terminer séparément une tâche et ses sous-tâches directes transversales. Le dialogue de déblocage précise le motif.
- Les agents reçoivent le taux calculé sans les anciens taux manuels inactifs dans la copie de la fiche.

## 0.11.2 · 22 décembre 2026

- Le bouton « Annuler la modification » garde une bordure visible dans la discussion et la liste des propositions.

## 0.11.1 · 22 décembre 2026

- Smarty propose deux modes, Discussion par défaut et Propositions, avec un seul bouton Envoyer.
- Smarty 0.6.1 précise aux agents les taux calculés par le lecteur de Projets+.

## 0.11.0 · 22 décembre 2026

- Statuts modifiables, motif et date de reprise facultative pour une pause. Vérification des tâches, décisions et livrables avant clôture.
- Clôture facultative du jalon avec sa dernière tâche. Affichage des tâches hors calcul sous leur parent et aperçu du changement de progression.
- Avec Smarty 0.6.0, déverrouillage confirmé, brouillons par onglet et suggestions de déblocage.

## 0.10.0 · 21 décembre 2026

- Atelier Projets devient Projets+. L’identifiant `projet-plus` remplace `atelier-projets` pour le dossier, le menu, les liens, les routes locales et les paquets.
- Pour utiliser le dialogue, associer cette version à Smarty 0.5.0. Conserver les dossiers `data` des deux plugins lors de la migration.

## 0.9.2 · 21 décembre 2026

- Atelier détecte la présence de Smarty à la lecture du projet. Sans ce plugin, les commandes de discussion et les propositions disparaissent. L’édition et le verrouillage restent disponibles.

## 0.9.1 · 21 décembre 2026

- Smarty affiche les tableaux Markdown des réponses de Codex et Claude Code, y compris dans les échanges précédents. Les tableaux larges défilent horizontalement. Le bouton « Copier » garde le texte original.

## 0.9.0 · 21 décembre 2026

- Édition de toutes les fiches compatibles, même sans échéance, tâche ou jalon. L’interrupteur en haut à droite verrouille chaque projet séparément.
- Discussion et propositions par projet et par agent avec Smarty 0.4.0. Depuis un livrable, sa fiche rejoint les données du projet.
- Vérification du verrou et de l’empreinte sur le serveur avant enregistrement. L’annulation manuelle reste disponible en changeant de projet dans la page.

## 0.8.1 · 21 décembre 2026

- Smarty sélectionne un agent disponible à l’ouverture. Les agents indisponibles sont grisés. Si aucun agent ne répond au contrôle local, tu peux relancer la vérification et consulter les propositions déjà enregistrées.
- Le compteur précise « Propositions en attente ». L’aide explique ce que Smarty enregistre dans ton AIOS.

## 0.8.0 · 21 décembre 2026

- Discussion de Smarty en grand format, aide sur la conservation des données et confirmation de nouvelle discussion.
- Cartes numérotées, motifs, états et bilan. Après modification, l’aperçu indique « Aperçu de la modification » et le bouton « Appliquer la modification ».
- Repérage de la tâche pendant trois secondes et retour aux propositions.
- Confirmation du refus et comparaison avant annulation des opérations manuelles ou proposées.

## 0.7.0 · 21 décembre 2026

- Propositions de Smarty dans la discussion et la vue d’ensemble de Site vitrine.
- Aperçu, modification, validation individuelle et annulation de la dernière opération sur les tâches.

## 0.6.0 · 21 décembre 2026

- Smarty 0.2.0 affiche les réponses Markdown, le modèle et la durée des nouveaux échanges.
- Fenêtre agrandie avec mode étendu et copie de chaque réponse.

## 0.5.0 · 21 décembre 2026

- Discussion en lecture seule avec Smarty depuis l’en-tête de Site vitrine et le rapport de recette mobile.
- Fils séparés pour Codex et Claude Code, sources consultables et envoi explicite.

## 0.4.1 · 21 décembre 2026

- Statuts sur fond coloré dans À examiner, Documents récents et Documents, avec des teintes adaptées au mode nuit.
- Les listes signalent une demande de correction en attente. L’Outbox conserve le statut de validation de la fiche.

## 0.4.0 · 21 décembre 2026

- Vue d’ensemble en trois sections, avec les interventions attendues, les documents récents et les décisions prises.
- Lecture du document par défaut, accès aux fichiers et aux commentaires. Le statut de la fiche du livrable prévaut sur la mention du projet.
- Dans Site vitrine, commentaire ou demande de correction dans le Bureau et validation explicite par l’Outbox.

## 0.3.0 · 21 décembre 2026

- ERGO-01 et 02. Résumé de la fiche et prochaine action cliquable, calculée selon l’ordre des tâches. Fin du choix manuel de priorité. Échéance modifiable dans « Jalons et tâches ».
- ERGO-03 à 05. Jalons en cours et sélectionné distincts, compteurs compacts et dates relatives.
- ERGO-06 et 07. Validation et consultation depuis la vue d’ensemble, gestion dans l’onglet dédié et retour au dernier jalon après consultation des tâches transversales.

## 0.2.1 · 21 décembre 2026

- Clic sur le texte pour consulter, case à cocher avec confirmation pour valider ou rouvrir.
- Choix d’une priorité parmi les tâches ouvertes de Site vitrine. Reprise sur son jalon, sélection de la suite et mise à jour de la prochaine étape du Bureau en une écriture.
- Les autres projets restent en lecture seule. La carte d’accueil du Pont reste gérée par Pont.

## 0.2.0 · 21 décembre 2026

- P1.1 et P1.2 sur Site vitrine. Cinq vues par projet et frise chronologique en complément de la liste des jalons.
- Ajout, renommage, déplacement et suivi des tâches. Choix de la prochaine action et modification de l’échéance du projet.
- Ajout, renommage, datation, clôture explicite et réouverture des jalons.
- Enregistrement par Interface, recalcul officiel et annulation de la dernière modification de session sous contrôle d’empreinte. Une version différente sur le disque interrompt l’enregistrement.
- Les autres projets restent en lecture seule. La validation des livrables et les commentaires sont hors périmètre.

## 0.1.0 · 21 décembre 2026

Première version locale pour le laboratoire Atelier Azur. Sélection de projet, progression expliquée, frise datée et jalons sans date, tâches reconnues et cases hors calcul, décisions, documents et fil Git et journal. Lecture seule, en parallèle de Projets officiel. Les tests font partie du dépôt de développement.
