# Développer Projets+

La racine correspond au contenu du plugin `plugins/projet-plus`. Le pilote Linux 0.17.0 s’active avec [installer.py](installer.py). Copier le répertoire seul ne crée ni l’activation locale ni le lien de la skill. Smarty reste facultatif.

## Tests

Depuis la racine du dépôt, avec Node.js 18 ou plus récent et Git, lance `node --test tests/*.test.js`. Les tests couvrent aussi le rendu Markdown de l’interface de Smarty.

Un contrôle d’historique supplémentaire utilise la variable `AIOS_P0_COPIE` lorsqu’elle désigne une copie de test du laboratoire sous `/tmp/`. Sans cette copie, le test est ignoré.

## Distribution

`git archive --prefix=projet-plus/ HEAD` produit le contenu du plugin sans les fichiers de développement. Les scénarios croisés et le laboratoire sont maintenus séparément dans le dépôt d’intégration `smart-aios`.

Après avoir indexé les changements avec Git, exécute `python3 -B tests/empreintes.py` puis ajoute `empreintes.json` au commit. Les empreintes couvrent les fichiers de l’archive Git, sauf le manifeste lui-même. Vérifie-les avec `python3 -B tests/empreintes.py --verifier`.
