# SnapNote 4

Application de relevé de terrain pour les métiers du courant faible : photos annotées, matériel,
checklists, réserves, mémos vocaux, signatures et rapport PDF. Elle s'installe comme une appli
(PWA) sur téléphone, tablette et ordinateur, et fonctionne sans réseau.

## Mettre en ligne

L'appli est un site statique : aucun serveur, aucune base de données, aucune étape de compilation.

1. Copier **tout le contenu de ce dossier** (en gardant les sous-dossiers `css`, `js`, `icons`)
   dans un dossier du site, par exemple `snapnote/` sur GitHub Pages.
   Sur github.com : *Add file → Upload files*, puis glisser les fichiers et dossiers.
2. Ouvrir l'adresse dans Chrome (ex. `https://moncompte.github.io/snapnote/`).
3. Menu du navigateur → *Installer l'application*.

Le site doit être servi en **HTTPS** (c'est le cas de GitHub Pages). Ouvrir `index.html`
directement depuis un dossier de l'ordinateur ne fonctionne pas.

## Publier une mise à jour

1. Modifier les fichiers.
2. Changer le numéro de version **aux deux endroits** : `VERSION` dans `js/version.js` et dans `sw.js`.
3. Si un fichier a été ajouté ou renommé, mettre à jour la liste `FILES` de `sw.js`.
4. Remettre les fichiers en ligne.

Au lancement suivant avec du réseau, chaque appareil affiche « Une nouvelle version est prête »
avec un bouton *Mettre à jour*. Les dossiers et les réglages sont conservés.

## Données

- Tout est stocké **sur l'appareil** (IndexedDB). Rien n'est envoyé en ligne.
- Seules deux fonctions utilisent le réseau : la dictée (moteur vocal du navigateur) et l'adresse
  GPS (géocodage OpenStreetMap). Les mémos vocaux, eux, fonctionnent hors connexion.
- Il n'y a pas de synchronisation entre appareils. Pour passer un dossier du téléphone à la
  tablette : *Rapport → Sauvegarde* crée un fichier `.snap`, à importer sur l'autre appareil
  (bouton ⬆ de l'accueil).
- *Réglages → Tout sauvegarder* exporte l'ensemble des dossiers. À faire régulièrement :
  désinstaller l'appli ou vider les données du navigateur efface les dossiers.
- Les dossiers de SnapNote 3 présents sur le même site sont repris automatiquement au premier
  lancement. L'ancienne version et ses données ne sont pas modifiées.

## Organisation du code

```
index.html              coquille de la page, icônes de l'interface
sw.js                   fonctionnement hors connexion et mises à jour
manifest.webmanifest    installation en tant qu'appli
css/app.css             tout le style ; un thème = un bloc de variables
js/main.js              démarrage
js/version.js           numéro de version, mises à jour
js/core/                briques communes
  db.js                   stockage (schéma versionné)
  model.js                dossiers, photos, calculs dérivés
  settings.js             réglages de l'appareil
  ui.js  nav.js           feuilles, menus, messages, navigation, touche retour
  catalog.js              catalogue matériel à l'exécution
  dictation.js media.js   dictée, mémos vocaux, GPS
  images.js               import et rendu des photos
js/data/                contenu déclaratif, sans logique
  symbols.js              pictogrammes du matériel
  templates.js            types de dossier, modèles de checklist, priorités, unités
  demo.js                 dossier d'exemple
js/draw/render.js       dessin des annotations (éditeur, vignettes, PDF)
js/views/               un fichier par écran : home, project, editor, settings, forms
js/export/              pdf.js (moteur), report.js (mise en page), zip.js, exports.js
```

## Faire évoluer

| Besoin | Où |
|---|---|
| Ajouter un équipement au catalogue | une entrée `{ key, cat, name, code, svg }` dans `js/data/symbols.js` |
| Ajouter un modèle de checklist | une entrée dans `CHECKLISTS` de `js/data/templates.js` |
| Ajouter un type de dossier | `TYPES` dans `js/data/templates.js` |
| Ajouter une section au rapport | une fonction dans `js/export/report.js` + une ligne dans `SECTIONS` de `js/core/model.js` |
| Changer les couleurs | les variables en tête de `css/app.css` |
| Ajouter un champ à un dossier | valeur par défaut dans `normalizeProject()` de `js/core/model.js` |
| Changer la structure du stockage | incrémenter `VERSION` dans `js/core/db.js` et compléter `upgrade()` |
| Ajouter un outil de dessin | un type dans `js/draw/render.js`, un bouton et un cas dans `js/views/editor.js` |

Le format de sauvegarde `.snap` est une archive ZIP : `snapnote.json` (dossiers, annotations),
`photos/` (originaux) et `audio/` (mémos). Il peut servir de base à une synchronisation ou à un
import dans un autre outil.

## Compatibilité

Chrome et Edge récents sur Android, Windows, macOS et ChromeOS ; Safari sur iPad et iPhone
(la dictée et le partage de fichiers y dépendent de la version d'iOS). Le stylet avec pression
et le rejet de la paume demandent un appareil qui les prend en charge (S Pen, Apple Pencil,
Surface Pen).
