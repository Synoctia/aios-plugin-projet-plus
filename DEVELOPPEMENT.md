# Développer Projets+

La racine correspond au contenu du plugin `plugins/projet-plus`. Le pilote Linux et Windows 0.20.0 s’active avec [installer.py](installer.py). Copier le répertoire seul ne crée ni l’activation locale ni le lien de la skill. Smarty 0.10.1 reste facultatif.

## Tests

Depuis la racine du dépôt, avec Node.js 18 ou plus récent et Git, lance `node --test tests/*.test.js`. Les tests couvrent aussi le rendu Markdown de l’interface de Smarty.

Un contrôle d’historique supplémentaire utilise la variable `AIOS_P0_COPIE` lorsqu’elle désigne une copie de test du laboratoire sous `/tmp/`. Sans cette copie, le test est ignoré.

Sous PowerShell, utilise `node --test (Get-ChildItem tests/*.test.js).FullName`. Pour la recette, crée un AIOS jetable sous le répertoire temporaire du système dans `aios-client-…/AIOS`, avec une fiche active `projets/atelier-photo.md`, le domaine `operations` et un port dédié. Active Projets+ puis démarre Interface. Lance `python -B tests/parcours.py --root CHEMIN_AIOS` puis relance avec `--reprise` après redémarrage. Cette recette crée et modifie un projet fictif. Elle exige Projets+ seul. Avec Playwright Python et Chromium, ajoute `--navigateur` pour tester la synthèse, la navigation et le menu de statut sur la fiche verrouillée.

Lance aussi `python -I -B tests/catalogue.py` après mise à jour des empreintes. Cette suite teste les fins de ligne, l’activation de Smarty et la compatibilité des versions. Sous Windows, elle vérifie aussi le refus d’un fichier de propositions lié ou de permissions NTFS trop larges sur un registre fictif ou son dossier.

## Distribution

`git archive --prefix=projet-plus/ HEAD` produit le contenu du plugin sans les fichiers de développement. Les scénarios croisés et le laboratoire sont maintenus séparément dans le dépôt d’intégration `smart-aios`.

Après avoir indexé les changements avec Git, exécute `python3 -B tests/empreintes.py` puis ajoute `empreintes.json` au commit. Les empreintes couvrent les fichiers de l’archive Git, sauf le manifeste lui-même. Vérifie-les avec `python3 -B tests/empreintes.py --verifier`.
