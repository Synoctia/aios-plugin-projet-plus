# Projets+ · Guide d’utilisation

À l’installation, les projets existants sont en lecture seule. Après déverrouillage, chaque fiche compatible `projets/<identifiant>.md` peut être modifiée depuis Projets+. Un projet créé avec le gabarit d’AIOS apparaît après **Relire**. Son identifiant se compose de lettres minuscules sans accent, de chiffres et de tirets entre les mots. Projets officiel reste accessible depuis le menu SM4RT.

Ce pilote Synoctia cible GNU/Linux et Windows 11 natif sur NTFS, le contrat SMART AIOS 1 et Interface stable 1.2.x (à partir de 1.2.1) ou 1.3.x. Il utilise le serveur Node d’Interface. Toutes les fonctions de gestion de projet sont disponibles sans Smarty.

## Découvrir Projets+ en cinq minutes

Après l’installation, ouvre **Projets+** dans le Pont. Utilise l’exemple facultatif **Démo Projets+ · Site vitrine de l’atelier**. La [notice](PLUGIN.md#exemple-facultatif) explique comment le créer. L’exemple contient deux jalons et quatre tâches.

**1 minute · Repère la prochaine action.** Sous le titre, clique sur « Tester le formulaire sur mobile ». Vérifie que le détail indique le jalon **Formulaire**, puis clique sur **Fermer**.

**1 minute · Prépare un essai.** Clique sur **Discuter avec Smarty**. La discussion sert à poser une question. Choisis **Propositions** pour préparer un changement. Déplie **Données envoyées** pour vérifier ce que recevra le fournisseur. Pour cet essai, reste sur la fiche fictive.

**2 minutes · Ajoute une tâche.** Envoie ce message.

> Propose une seule tâche dans le jalon Formulaire pour vérifier que la demande de devis arrive bien.

Relis la proposition. Si elle convient, clique sur **Accepter**, puis **Voir la tâche**. Le projet change après ton accord.

**Sans Smarty ou sans agent disponible**, ouvre **Jalons et tâches**, sélectionne **Formulaire** et clique sur **Ajouter une tâche**. Saisis « Vérifier la réception du devis par e-mail » puis valide.

**1 minute · Annule l’essai.** Clique sur **Annuler** en haut de la fiche ou sur **Retour aux propositions** puis **Annuler la modification** pour un ajout de Smarty. Vérifie le résultat proposé et confirme. Tu dois retrouver les quatre tâches de départ.

Pour ranger l’exemple, clique sur son statut **Actif**, choisis **Abandonné** et indique « Fin de la découverte ». Tu le retrouveras sous **Archives**.

## Tous les projets

La page d’accueil affiche les projets en cours par échéance, puis les projets en pause. Les projets sans date viennent en dernier dans chaque groupe. Les compteurs suivent les filtres. Déplie **Archives** sous le tableau pour retrouver les projets clos ou abandonnés.

La synthèse est en lecture seule. L’avancement et la prochaine action reprennent ceux de la fiche. Clique sur une ligne pour ouvrir le projet, puis sur **Tous les projets** pour revenir au tableau sans perdre tes filtres. Les liens directs vers les fiches et leurs onglets restent utilisables. Le bouton **Nouveau** se trouve sous le tableau.

## Retrouver un projet

Saisis quelques mots du nom, de l’objectif, du domaine, du statut ou de la prochaine action. Les accents et les majuscules sont facultatifs. Les archives correspondantes se déplient. **Filtres** combine un statut et un domaine. Effacer la recherche réinitialise aussi les filtres. Entrée ouvre le premier résultat. Filtrer la liste laisse la fiche en cours ouverte jusqu’au choix d’un autre projet.

## Préparer un projet avec un agent

Depuis une nouvelle session ouverte à la racine de cet AIOS, utilise `$creer-projet` dans Codex ou `/creer-projet` dans Claude Code avec tes notes. Tu peux aussi demander « Prépare un projet de refonte du site avec une étape de cadrage puis une étape de réalisation ».

Si les étapes sont floues, l’agent te propose plusieurs façons de les organiser et explique sa préférence. Réponds avec tes mots ou en une ligne (`1A, 2C`). Si ta demande est claire, il passe directement à l’aperçu. Relis les jalons, les tâches et la prochaine action. L’agent attend ton accord avant de créer le projet, y compris après une correction. Le formulaire **Nouveau** reste disponible indépendamment des agents.

La [skill](skills/creer-projet/SKILL.md) passe par le service local de Projets+ démarré dans ce même AIOS. La commande `apercu` ne crée aucun fichier. La commande `creer` vérifie l’empreinte de la fiche prévisualisée. Si le plan ou le jour de création change, recommence l’aperçu. La confirmation humaine est une étape de la skill. L’empreinte contrôle la correspondance du contenu.

## Créer et archiver

**Nouveau** ouvre un formulaire. Indique le nom, le domaine et une première tâche. Tu peux préciser l’objectif et l’échéance. Le projet démarre au statut Actif. Sa première tâche devient sa prochaine action. Si tu laisses l’objectif vide, le nom sert de résumé.

Projets+ construit un identifiant à partir du nom. Il vérifie les noms déjà utilisés, archives comprises, et crée la fiche dans `projets/` sans remplacer de fichier. Il demande ensuite au service local d’Interface de mettre les index à jour. Si l’indexation échoue, la fiche existe déjà. Relis la liste et vérifie les index avant de poursuivre.

Clique sur le **statut** du projet pour le modifier ou l’archiver. Si la fiche est verrouillée, confirme **Activer l’édition**. Le choix du statut s’ouvre alors directement. Tu peux annuler à cette étape et garder le statut actuel. L’édition restera activée pour ce projet.

- Choisis **Clos** quand le travail est terminé. Vérifie les points en attente puis confirme la clôture.
- Choisis **Abandonné** si tu arrêtes le projet, même avec des tâches ouvertes. Indique le motif.
- Choisis **En pause** pour une interruption temporaire. Le projet restera dans la liste principale.

Déplie **Archives** sous les projets ou utilise le groupe du même nom sur mobile. Les fiches, tâches et livrables gardent leur emplacement. L’archivage active la lecture seule dans Projets+ et Smarty. Tu peux consulter les documents et les propositions et discuter avec Smarty. **Restaurer le projet** réactive l’édition, remet le statut à Actif et retire le motif courant de l’abandon. Si l’archive avait déjà un verrou manuel, retire-le avant de restaurer le projet. Juste après l’archivage, **Annuler l’archivage** restitue le statut et le motif précédents. Les tâches et les jalons gardent leur état.

## Verrouiller un projet

Sur un projet non archivé, clique sur **Édition activée** en haut à droite pour passer en **Lecture seule**. Clique à nouveau pour déverrouiller la fiche. Le statut du projet reste indépendant de ce choix. Le verrou est commun aux onglets de cette installation. Clique sur **Relire** pour actualiser un autre onglet déjà ouvert.

Le verrou empêche les modifications du projet, les commentaires et la validation depuis Projets+, ainsi que l’application et l’annulation de propositions. Tu peux toujours discuter, demander des propositions, les examiner et les refuser. Le contrôle s’effectue aussi sur le serveur. Un éditeur externe ou le Bureau officiel conservent leurs propres droits.

Le fichier `.git/projets-plus/verrous/verrous.json` conserve les identifiants verrouillés. Conserve ce fichier lors des mises à jour. Une structure ambiguë, une fiche non modifiable dans Interface ou un registre de verrous illisible désactivent l’édition.

## Changer le statut

En édition, clique sur le badge près du domaine. Bloqué, En pause et Abandonné demandent un motif. Une pause accepte une date de reprise indicative. Lever le blocage ou reprendre le projet passe le statut à Actif après ta confirmation. Une ancienne fiche peut afficher « Motif non renseigné ». Choisis **Modifier le motif** pour le compléter.

Le champ officiel `statut` garde sa valeur normalisée. La section Markdown `## Suivi du statut (Projets+)` contient le motif courant et la date éventuelle. Changer de statut remplace ces informations et les retire si elles ne sont plus utiles. Une modification de statut préserve les tâches, les jalons et la prochaine action. Les fiches restent dans `projets/` et visibles dans Projets+. Clos et Abandonné sortent du suivi des projets actifs du socle.

Après le dernier jalon, vérifie les tâches transversales. Quand les tâches comptées sont terminées, **Examiner la clôture** récapitule les points encore ouverts. Pour clore un projet malgré des éléments en attente, confirme ce choix explicitement. Les décisions sont repérées dans les tâches selon les intitulés décrits plus bas. Les livrables restent à traiter séparément.

## Reprendre un projet

- **Vue d’ensemble**. Le résumé sous le titre reprend directement le champ `resume` de la fiche Markdown. S’il est vide, la ligne disparaît. Il n’y a ni appel à un modèle de langage ni copie du résumé.
- **Prochaine action**. Clique sur l’intitulé pour voir la tâche. Projets+ prend la première tâche ouverte du premier jalon ouvert qui en contient, dans l’ordre du fichier. Les tâches transversales viennent ensuite. Quand tout est fait, Projets+ affiche « Aucune tâche restante » et vide `prochaine_etape`.
- **Jalons**. Le point orange « En cours » indique le jalon de la prochaine action. La bordure et le losange indiquent le jalon consulté. Clique sur une autre carte sans changer la priorité. Chaque compteur donne le nombre de tâches terminées sur le total du jalon. Les délais relatifs utilisent la date du jalon et le jour local du navigateur. Les tâches n’ont pas d’échéance propre. Chronologie reste disponible.
- **Tâches**. Clique sur le libellé pour consulter le détail et sur la case pour valider ou rouvrir, avec confirmation. Annuler ou Échap conserve la fiche. Les tâches terminées sont repliables.
- **Transversales**. Le nombre du bouton indique le total. La liste donne le nombre de tâches terminées sur ce total. « Retour au jalon » retrouve la dernière carte sélectionnée.
- **Gérer les tâches**. Le bouton ouvre « Jalons et tâches » en conservant la sélection. Utilise les flèches pour changer l’ordre dans un groupe, le crayon pour renommer ou déplacer et « Ajouter une tâche » pour créer une tâche. « Échéance du projet » permet d’ajuster la date du projet.

Après une modification des tâches ou des jalons, sauf pour une transition entre deux états ouverts, le champ `prochaine_etape` est mis à jour en même temps que les tâches. Le Bureau et Projets lisent ce champ. L’ancien commentaire de priorité de la version 0.2.1 est ignoré et retiré lors de la prochaine modification. Une consultation ne réécrit jamais une fiche. En cas d’édition extérieure, l’éditeur externe doit maintenir ce champ pour le Bureau. La priorité affichée dans Projets+ est toujours recalculée à la relecture. Sans tâche, une consigne déjà présente reste visible. Une première tâche ou un premier jalon crée la section manquante. Les tâches transversales qui comportent des sous-tâches ne peuvent pas être transférées dans un jalon car Interface aplatirait leur hiérarchie.

## Suivre les tâches en Kanban

Dans **Jalons et tâches**, choisis **Kanban** pour voir toutes les tâches du projet, y compris les transversales. **Liste** reste la vue par défaut. Clique sur le titre pour lire le détail ou sur le nom du jalon pour retrouver sa liste.

En édition, déplace une carte à la souris ou utilise son menu d’état au clavier ou sur mobile. Passer de **À faire** à **En cours** s’enregistre immédiatement, sans changer l’ordre, la prochaine action ou le pourcentage. **Annuler** rétablit l’état précédent. Une tâche en cours reste ouverte dans la liste.

Le passage à **Terminé** et la réouverture demandent confirmation. Le dernier élément terminé d’un jalon permet aussi de le clore. Pour modifier les tâches d’un jalon clos, rouvre-le dans la liste. Les sous-tâches hors calcul restent attachées à leur tâche et visibles dans la liste. Le tableau est consultable en lecture seule et dans les archives.

Projets+ conserve l’état **En cours** dans un commentaire Markdown `<!-- projet-plus:en-cours -->` en retrait juste sous la tâche. Si tu déplaces la tâche manuellement dans un éditeur, déplace aussi ce commentaire. Une case cochée reste prioritaire.

## Discuter avec Smarty

Smarty est facultatif. En son absence, Projets+ conserve ses commandes de gestion et de verrouillage. Les boutons de discussion et les propositions sont masqués. Après l’ajout ou le retrait du plugin, clique sur **Relire**. Si Smarty est installé mais ne répond plus, clique sur **Actualiser** dans la fenêtre de discussion.

Ouvre **Discuter avec Smarty** en haut du projet ou depuis un document rattaché à ce projet. Le premier bouton transmet la fiche du projet lors de l’envoi. Le second ajoute la fiche Markdown du document ouvert. Les deux utilisent le même fil pour ce projet et cet agent. Le sélecteur au-dessus du message permet de choisir **Discussion** pour une analyse ou **Propositions** pour préparer des modifications à valider individuellement. Changer de mode conserve le texte saisi. Seul **Envoyer** transmet la demande. Le mode Discussion revient à l’ouverture, au changement d’agent et après « Nouvelle discussion ». Smarty joint les taux d’avancement calculés à partir de la fiche. Les suggestions remplissent la zone de saisie. Déplie la ligne « Données envoyées » pour vérifier les sources transmises au fournisseur choisi. Utilise uniquement des données fictives.

**Fermer** permet de revenir au projet tout en laissant la demande en cours. **Arrêter** interrompt celle-ci sans rappeler les données déjà envoyées. **Nouvelle discussion** efface le fil local de cet agent après confirmation. Les réponses sont en lecture seule. La validation d’un livrable reste une action distincte dans l’Outbox.

Smarty affiche les tableaux Markdown dans les réponses des deux agents. Sur un écran étroit, fais défiler les tableaux larges horizontalement. **Copier** reprend le Markdown d’origine.

Survole l’icône d’information près des agents ou sélectionne-la au clavier ou au toucher pour connaître les règles de conservation. **Agrandir** permet de comparer deux cartes côte à côte sur grand écran.

À chaque ouverture, Smarty vérifie localement les agents configurés et leur connexion. Seuls les agents disponibles sont sélectionnables. Si les deux sont disponibles, Smarty reprend le dernier choix dans la page, ou Codex à la première ouverture. Chaque brouillon reste associé à son agent. Le quota est contrôlé à l’envoi.

Sous Windows, Smarty utilise la commande intégrée à l’application de bureau avec Codex dans un environnement isolé par AppContainer, sans élévation. Claude Code reste indisponible sur ce système tant que son quota ne peut pas être contrôlé.

Si aucun agent n’est disponible, vérifie l’installation et la connexion de Codex ou, sous Linux, de Claude Code, puis clique sur **Actualiser**. Les autres fonctions de Projets+ restent accessibles.

## Reprendre une modification avec Smarty

Les champs modifiés dans une proposition restent dans le stockage de session de l’onglet du navigateur. Rouvre la proposition pour retrouver le brouillon, même après rechargement. Si la fiche a changé, vérifie à nouveau l’aperçu. **Revenir à la proposition** rétablit le texte de l’agent. Accepter ou refuser efface le brouillon. Fermer l’onglet met normalement fin à cette session. Une indisponibilité du stockage est signalée.

Sur un projet non archivé, le bandeau de lecture seule permet de retirer le verrou manuel après confirmation. Les propositions restent en attente. L’aperçu indique les variations de progression lors de l’ajout ou du déplacement d’une tâche. Smarty demande aux agents de vérifier la chronologie et les prérequis. Cette analyse dépend de leur réponse. Pour un projet bloqué, le mode **Propositions** peut produire une suggestion de déblocage. **Examiner le déblocage** puis **Lever le blocage** confirme le passage à Actif. Si la fiche a changé, demande une nouvelle analyse.

## Examiner les propositions de Smarty

Essaie « Propose une seule tâche pour vérifier que la demande de devis arrive bien ». Choisis **Propositions**, puis **Envoyer**. L’agent peut suggérer jusqu’à cinq changements. Il peut aussi proposer de terminer une tâche ou une sous-tâche directe d’une tâche transversale. Chaque case se valide séparément. La clôture du jalon reste indépendante. La fiche reste intacte jusqu’à la validation individuelle.

Pour chaque carte, vérifie le motif, le changement et son effet sur la prochaine action. Choisis **Accepter** pour la proposition initiale. Après **Modifier** puis **Prévisualiser**, vérifie l’**Aperçu de la modification** et choisis **Appliquer la modification**. **Refuser** demande confirmation. Le bilan apparaît quand toutes les propositions affichées ont été traitées.

**Voir la tâche** repère la ligne pendant trois secondes. **Retour aux propositions** reste accessible sur cette ligne. Tu peux annuler la dernière modification de Smarty tant que la fiche reste inchangée. Si une autre édition intervient, rouvre les propositions pour vérifier le nouvel aperçu.

Les propositions sont regroupées par agent et numérotées par demande. **Discussion d’origine** affiche la demande et son résumé. En vue agrandie sur grand écran, les deux agents apparaissent côte à côte. Les mentions de similarité reposent sur les mots communs entre les intitulés ou sur le nom d’un livrable à valider. Elles servent de repères et laissent chaque choix indépendant.

**À examiner** regroupe les propositions en attente. Le compteur **Propositions en attente** compte uniquement les propositions à examiner. Un clic affiche aussi les décisions passées, même quand le compteur est à zéro. Le registre de chaque projet (`.git/projets-plus/smarty/propositions-<identifiant>.json`, ou `propositions.json` pour Site vitrine) conserve les propositions, leur état, la demande et le résumé d’origine ainsi que la copie nécessaire à la dernière annulation. Il survit au redémarrage et à **Nouvelle discussion**. Le reste du fil vit en mémoire. Conserve ce dossier si tu remplaces le plugin.

## Examiner les livrables

Dans la vue d’ensemble, **À examiner** réunit les livrables à valider, les pièces absentes et les commentaires en attente. Un rapport validé peut encore y apparaître si un commentaire reste à traiter. Les tâches ouvertes commençant par « Obtenir la décision », « Obtenir une décision », « Décider », « Arbitrer » ou « Trancher » ouvrent leur détail. Le repérage repose sur ces mots, sans appel à une IA. **Documents récents** présente les trois dernières pièces datées selon leur mise à jour ou leur création. **Dernières décisions** reprend les deux décisions consignées les plus récentes et leurs motifs.

Les pastilles indiquent ce qui attend ton attention. Orange pour « À valider », bleu pour « Décision à prendre », rouge pour une correction demandée ou une pièce absente, vert pour « Validé » et gris pour « En cours ». Clique sur la ligne ou sa pastille pour ouvrir le détail. Seule la confirmation dans la fenêtre valide le livrable.

Ouvre un livrable depuis la vue d’ensemble ou Documents.

- **Document** affiche le HTML statique isolé, l’image ou le PDF local. Quand la fiche constitue à elle seule le livrable, tu lis son texte mis en forme.
- **Fichiers** indique le chemin de la fiche, le fichier associé, la date et l’aperçu Markdown. Un fichier validé peut avoir quitté l’Outbox. La fiche du livrable donne son statut actuel, même si le projet ou la version historique du rapport évoquent encore la validation.
- **Commentaires** lit les remarques encore présentes dans le Bureau pour le chemin exact de cette fiche. Les anciennes relectures consignées dans le Markdown restent dans Fichiers.

Depuis **À examiner** ou **Documents**, clique sur **Modifier la fiche** pour ouvrir l’éditeur d’Interface. **Terminé** enregistre tes changements. Ferme le panneau pour retrouver le même document actualisé. La fiche reste **À valider** dans l’Outbox jusqu’à ta confirmation. Si tu fermes avec des modifications en attente, l’éditeur te propose de les enregistrer ou de les abandonner.

Le bouton apparaît pour les fiches Markdown modifiables d’un projet déverrouillé et non archivé. L’édition porte sur la fiche, même lorsqu’une pièce jointe est affichée.

Sur un livrable rattaché au projet déverrouillé, **Commenter** ajoute un commentaire local. **Demander une correction** enregistre un commentaire portant la mention « Correction demandée ». Les deux utilisent `/local/commentaires`. Rien n’est envoyé automatiquement à un agent. Le statut et les tâches restent inchangés.

**Valider le livrable** apparaît pour une fiche à valider présente dans l’Outbox, avec une empreinte vérifiable. Après confirmation, Projets+ relit le livrable et sa pièce pour détecter les changements, puis appelle `/local/outbox/valider` pour cette seule fiche. Ce contrôle ne verrouille pas le fichier. L’Outbox clôture la fiche et range la pièce. Les commentaires restent disponibles. La commande Annuler du projet ne défait ni les validations ni les commentaires.

## Modifier un projet

- **Jalons**. Ajoute un jalon, modifie son nom ou sa date. Lorsque tu coches la dernière tâche, garde la case « Clore également le jalon » cochée pour tout enregistrer en une fois. Décoche-la pour laisser le jalon ouvert. Un avancement à 100 % et une clôture sont deux informations distinctes. Tu peux rouvrir le jalon.
- **Projet**. Règle l’échéance dans « Jalons et tâches ». Vérifie la nouvelle valeur dans la vue d’ensemble.
- **Annulation**. Tu peux annuler la dernière modification de la session tant que l’empreinte de la fiche sur disque correspond à celle de la version enregistrée. Vérifie la valeur actuelle et le résultat prévu avant de choisir **Confirmer l’annulation**. **Conserver la modification** ou Échap laisse la fiche intacte. Ne compte pas sur cette fonction pour retrouver une session précédente.

Le serveur de Projets+ vérifie le verrou, reconstruit la modification, compare son empreinte avec celle de l’aperçu puis transmet la fiche au service officiel `/local/files/save` d’Interface puis reprend le calcul d’avancement officiel. Si une autre personne ou un agent a modifié la fiche entre-temps, le conflit HTTP 409 interrompt l’écriture. Conserve le texte que tu voulais ajouter, recharge la fiche et compare les deux versions avant de reprendre le changement. Évite les éditions simultanées. Le contrôle d’empreinte ne réserve pas le fichier.

## Lire les chiffres et les pièces

- Le calcul porte sur les jalons ou, en leur absence, sur les tâches reconnues. Sans base de calcul, l’avancement est inconnu. Les sous-tâches hors calcul apparaissent sous leur tâche parente. Les autres cases hors calcul indiquent leur section et leur ligne.
- Les pièces locales sont limitées au dossier de la fiche ou à l’Outbox. Le HTML statique accepté (1 Mio au maximum) est isolé dans un cadre sans permission de script ni accès réseau. Les PDF et images compatibles sont limités à 10 Mio par fichier. Le budget des pièces est de 25 Mio par projet. Les documents Markdown ou texte UTF-8 d’au plus 64 Kio ont un aperçu de 8 000 caractères maximum, dans une enveloppe de 64 000 par projet. Les formats incompatibles sont signalés.
- L’historique présente jusqu’à 40 commits de la fiche et des documents liés disponibles, ainsi que 40 entrées du journal portant l’identifiant du projet. Les heures Git correspondent à celles de l’auteur, sans conversion. Le journal garde le jour seul. Les anciens noms et les documents retirés de la fiche ne sont plus suivis. Une absence de Git ou du journal est signalée.

## Installation, mise à jour et retrait

Suis les [instructions techniques](PLUGIN.md). L’activation est propre à chaque installation. Les données locales des plugins et leurs sauvegardes se trouvent dans `.git/projets-plus/`. Une synchronisation Git ne les transfère pas. Les fichiers de projet restent dans `projets/`.

## Relier une mission à un client

Avec le plugin **Clients**, choisis un client dans **Nouveau projet** ou ouvre **Projets liés** puis **Créer un projet** dans sa fiche. Avec Clients 0.2.0 ou plus récent, le formulaire propose le client et le domaine d’activité du carnet. Tu peux changer ce domaine. Si le carnet ne précise aucun domaine disponible, choisis-le dans la liste. Rien ne s’écrit avant confirmation. Pour une mission existante, active son édition et associe-la depuis la fiche client.

Le lien sous le titre du projet ouvre la fiche dans un nouvel onglet. Si la liaison échoue après création, vérifie la fiche et associe le projet existant. Les liens restent dans le carnet. Sans carnet disponible, Projets+ fonctionne seul.
