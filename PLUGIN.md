---
name: projet-plus
description: Créer, piloter, archiver et restaurer des projets depuis le Pont.
contrat: 1
requiert: [interface]
menu: Projets+
icone: <path d="M3 4h14M3 10h14M3 16h14"/><circle cx="7" cy="4" r="2"/><circle cx="13" cy="10" r="2"/><circle cx="8" cy="16" r="2"/>
---
# Projets+

[Guide d’utilisation](GUIDE.md) · [Catalogue et installation manuelle](README.md#option-2--référencement-manuel)

## Brancher

Projets+ fonctionne seul. Conserve le plugin officiel `projets`. Installe Smarty uniquement sur demande.

1. Confirme la racine de l’AIOS et vérifie sa sauvegarde. Il faut Linux ou Windows 11 sur NTFS, un dépôt Git local avec dossier `.git`, le contrat 1, Interface stable 1.2.x (à partir de 1.2.1) ou 1.3.x configurée pour cet AIOS, Python 3.10+ et Node.js 18+. Travaille avec le compte propriétaire, sans élévation. Sous Windows, utilise PowerShell et vérifie que `python.exe` est dans le PATH du compte qui lance Interface.
2. Pour une mise à jour, utilise toujours le script de la nouvelle version. Celui de Projets+ 0.22.0 refuse Interface 1.3.1 et 1.3.2. Depuis cette racine, récupère la version publiée dans un dossier temporaire. Pour une première installation, si le socle vient de télécharger exactement cette version, tu peux utiliser directement `outil="$PWD/plugins/projet-plus/installer.py"` à la place du clonage.

Sous Windows, utilise PowerShell dans la racine de l’AIOS.

```powershell
$racine = (Get-Location).Path
$travail = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
git clone --depth 1 --branch v0.22.1 https://github.com/Synoctia/aios-plugin-projet-plus.git "$travail"
$outil = Join-Path $travail "installer.py"
python -I -B "$outil" diagnostic --root "$racine"
```

Sous Linux, utilise Bash.

```bash
racine="$PWD"
travail="$(mktemp -d)"
git clone --depth 1 --branch v0.22.1 https://github.com/Synoctia/aios-plugin-projet-plus.git "$travail/projet-plus"
outil="$travail/projet-plus/installer.py"
python3 -I -B "$outil" diagnostic --root "$racine"
```

3. Si le diagnostic réussit, arrête Interface avec son gestionnaire habituel. Pour une première activation, lance les commandes ci-dessous. Si le diagnostic indique « Installation active », remplace `installer` par `maj`. En cas d’erreur, arrête la procédure et rapporte le message.

Sous Windows, utilise `python` à la place de `python3` pour toutes les commandes suivantes. La skill est reliée par une jonction NTFS, sans mode développeur.

```bash
python3 -I -B "$outil" installer --root "$racine"
python3 -I -B "$outil" verifier --root "$racine"
python3 systeme/scripts/plugins.py liste
```

4. Vérifie que `projet-plus` apparaît une seule fois en version 0.22.1. Relance Interface. Ouvre Projets+ et vérifie la version affichée près du titre. À la première installation, les fiches existantes sont en lecture seule. Une mise à jour conserve les verrous. La skill `creer-projet` est liée dans `skills/`. Une nouvelle session de l’agent peut être nécessaire.

L’installateur ajoute ou actualise l’entrée dans `plugins/catalogue.json`. Il refuse les dépôts inattendus et les doublons. Le téléchargement par le socle seul laisse l’activation à faire. Les empreintes vérifient la copie des fichiers. Utilise toujours le dépôt Synoctia attendu.

## Smarty sur demande

L’accès au dépôt privé de Smarty est nécessaire. Sous Windows 11 sur NTFS, utilise Python 3.10+ et le compte propriétaire sans élévation. Smarty utilise la commande intégrée à l’application de bureau avec Codex dans un AppContainer. Le diagnostic automatique indique si l’application et le profil sont détectés. Une alerte sur la session laisse Projets+ utilisable. Claude Code reste indisponible sous Windows tant que le contrôle du quota manque.

Après le diagnostic et l’arrêt d’Interface, utilise un clone autorisé du tag `v0.10.1` dans un dossier temporaire distinct de Projets+. Pour une installation commune, remplace `maj` par `installer`. Arrête la procédure dès la première erreur.

```powershell
$smarty = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
git clone --depth 1 --branch v0.10.1 https://github.com/Synoctia/aios-plugin-smarty.git "$smarty"
python -I -B "$outil" maj --avec-smarty --source-smarty "$smarty" --root "$racine"
python -I -B "$outil" verifier --root "$racine"
```

Avec un accès Git SSH autorisé, `--avec-smarty` seul récupère ce tag. Vérifie les deux versions dans `plugins.py liste`, puis redémarre Interface et ouvre le dialogue sans envoyer de message. N’inscris aucun jeton dans le catalogue ou la commande.

## Exemple facultatif

Après redémarrage, uniquement sur demande, lance `python3 -I -B "$outil" exemple --root "$racine"` pour lister les domaines. Relance avec `--domaine NOM` pour créer un seul projet fictif et obtenir son lien. Suis ensuite le [parcours de cinq minutes](GUIDE.md#découvrir-projets-en-cinq-minutes).

## Mettre à jour, restaurer ou retirer

Utilise une copie temporaire de l’installateur publiée avec la version cible. Arrête Interface avant toute modification. Reprends les contrôles ci-dessus et redémarre Interface ensuite. Évite une mise à jour globale par `plugins.py maj` qui remplacerait le code sans synchroniser l’activation. Cible les autres plugins individuellement.

- **Mise à jour**. Utilise `maj`. Si Smarty est déjà installé, mets les deux plugins à jour ensemble avec [la procédure dédiée](#smarty-sur-demande).
- **Restauration**. Utilise `restaurer --sauvegarde NOM` avec le nom du dossier affiché avant l’opération à annuler. Cette commande remet le code des plugins sauvegardés et adapte le catalogue. Elle conserve les fiches, verrous et propositions courants.
- **Retrait**. Utilise `retirer --smarty-seul` pour garder Projets+ ou `retirer` pour enlever les deux et le lien de la skill. Les entrées ajoutées automatiquement sont retirées, celles fournies manuellement sont rétablies. Contrôle le résultat avec `python3 systeme/scripts/plugins.py liste` après un retrait complet.

Chaque commande de gestion prend aussi `--root "$racine"`. Les sauvegardes locales se trouvent dans `.git/projets-plus/sauvegardes/`. Elles incluent les données locales des plugins, mais ne couvrent pas les fiches de l’AIOS.
