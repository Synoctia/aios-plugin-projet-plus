# Développer Projets+

La racine correspond au contenu du plugin `plugins/projet-plus`. Le pilote Linux et Windows 0.22.1 s’active avec [installer.py](installer.py). Copier le répertoire seul ne crée ni l’activation locale ni le lien de la skill. Smarty 0.10.1 reste facultatif.

## Compatibilité Interface

L’installateur vérifie le contrat 1 du socle, le contrat annoncé dans le manifeste d’Interface et sa branche stable. L’interface est arrêtée pendant une installation. Les outils de lecture sont contrôlés par les routes du plugin au démarrage des requêtes. La recette vérifie les échanges avec le serveur en fonctionnement, y compris les écritures. Avant d’accepter une nouvelle branche mineure, rejoue le parcours complet, le calque et la mise à jour avec retour arrière.

## Tests

Depuis la racine du dépôt, avec Node.js 18 ou plus récent et Git, lance `node --test tests/*.test.js`. Les tests couvrent aussi le rendu Markdown de l’interface de Smarty.

Un contrôle d’historique supplémentaire utilise la variable `AIOS_P0_COPIE` lorsqu’elle désigne une copie de test du laboratoire sous le répertoire temporaire configuré pour Node.js. Sans cette copie, le test est ignoré.

Sous PowerShell, utilise `node --test (Get-ChildItem tests/*.test.js).FullName`. Pour la recette, crée un AIOS jetable sous le répertoire temporaire du système dans `aios-client-…/AIOS`, avec une fiche active `projets/atelier-photo.md`, le domaine `operations` et un port dédié. Active Projets+ puis démarre Interface. Lance `python -B tests/parcours.py --root CHEMIN_AIOS` puis relance avec `--reprise` après redémarrage. Cette recette crée et modifie un projet fictif. Elle exige Projets+ seul. Avec Playwright Python et Chromium, ajoute `--navigateur` pour tester la synthèse, la navigation et le menu de statut sur la fiche verrouillée.

Lance aussi `python -I -B tests/catalogue.py` après mise à jour des empreintes. Cette suite teste les fins de ligne, l’activation de Smarty et la compatibilité des versions. Sous Windows, elle vérifie aussi le refus d’un fichier de propositions lié ou de permissions NTFS trop larges sur un registre fictif ou son dossier.

## Intégration facultative de Clients

Depuis cette racine, lance `python -B tests/clients.py --clients ../aios-plugin-clients` avec une copie de confiance des sources de Clients. La recette utilise son banc de test, télécharge un AIOS et Interface dans un dossier temporaire et contrôle les deux plugins seuls puis ensemble. Ajoute `--navigateur` avec Playwright et Chromium pour tester le parcours utilisateur et simuler le futur Clients+.

Le carnet conserve les liens. Projets+ consulte le menu des plugins, puis lit `GET /local/<carnet>/resume` et appelle `POST /local/<carnet>/lier` après création. Les deux identifiants reconnus sont `clients` et `clients-plus`. Si les deux répondent, le carnet commun de Clients est prioritaire. Un lien de création peut désigner explicitement son carnet.

## Édition des livrables

Avec Playwright Python et Chromium, lance `python3 -B tests/calque.py --root CHEMIN_AIOS` sur un AIOS jetable sous `aios-client-…/AIOS`, avec Interface démarrée, le Pont, le domaine operations et Projets+ activé. Le test crée un projet et deux livrables fictifs et modifie les verrous dans cette copie. Utilise une copie neuve à chaque passage.

Le calque d’Interface 1.2.1 s’ouvre en lecture. Projets+ active une seule fois la commande native `#edit` du cadre correspondant au chemin demandé. Si le balisage change, vérifie cette étape en priorité. Toute la saisie et la gestion des modifications en attente restent dans Interface.

## Distribution

`git archive --prefix=projet-plus/ HEAD` produit le contenu du plugin sans les fichiers de développement. Les autres scénarios croisés et le laboratoire sont maintenus séparément dans le dépôt d’intégration `smart-aios`.

Après avoir indexé les changements avec Git, exécute `python3 -B tests/empreintes.py` puis ajoute `empreintes.json` au commit. Les empreintes couvrent les fichiers de l’archive Git, sauf le manifeste lui-même. Vérifie-les avec `python3 -B tests/empreintes.py --verifier`.
