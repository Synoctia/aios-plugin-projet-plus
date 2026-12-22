# Développer Projets+

La racine correspond au contenu du plugin `plugins/projet-plus`. Le pilote Linux 0.15.0 s’active avec le kit P2-A. Copier le répertoire seul ne crée ni l’activation locale ni le lien de la skill. Smarty reste facultatif.

## Tests

Depuis la racine du dépôt, avec Node.js 18 ou plus récent et Git, lance `node --test tests/*.test.js`. Les tests couvrent aussi le rendu Markdown de l’interface de Smarty.

Un contrôle d’historique supplémentaire utilise la variable `AIOS_P0_COPIE` lorsqu’elle désigne une copie de test du laboratoire sous `/tmp/`. Sans cette copie, le test est ignoré.

## Distribution

`git archive --prefix=projet-plus/ HEAD` produit le contenu du plugin sans les fichiers de développement. Les scénarios croisés, le laboratoire et l’installateur P2-A sont maintenus séparément dans le dépôt d’intégration `smart-aios`.
