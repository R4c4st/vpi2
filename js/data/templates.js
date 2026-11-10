/* Types de dossier, statuts et modèles de checklist.
   Tout est déclaratif : ajouter un modèle = ajouter une entrée ici. */
export const TYPES = [
  { key: 'vpi', name: 'Visite technique', short: 'VPI', report: 'Compte-rendu de visite technique' },
  { key: 'chantier', name: 'Chantier / installation', short: 'Chantier', report: "Rapport d'installation" },
  { key: 'sav', name: 'SAV / dépannage', short: 'SAV', report: "Rapport d'intervention" },
  { key: 'regie', name: 'Régie / maintenance', short: 'Régie', report: 'Rapport de maintenance' },
  { key: 'audit', name: 'Audit / relevé', short: 'Audit', report: "Rapport d'audit" },
  { key: 'autre', name: 'Autre', short: 'Dossier', report: 'Fiche terrain' },
];
export const STATUS = [
  { key: 'active', name: 'En cours' },
  { key: 'done', name: 'Terminé' },
  { key: 'archived', name: 'Archivé' },
];
export const PRIOS = [
  { key: 3, name: 'Haute' },
  { key: 2, name: 'Normale' },
  { key: 1, name: 'Basse' },
];
export const UNITS = ['u', 'm', 'ml', 'lot', 'h'];

export const CHECKLISTS = [
  { key: 'acces', name: "Contrôle d'accès", items: [
    'Portes relevées (nombre, type, sens d’ouverture)',
    'Type d’huisserie et de verrouillage (ventouse, gâche, serrure)',
    'Emplacement et hauteur des lecteurs',
    'Bouton poussoir et bris de glace côté sortie',
    'Emplacement centrale et coffret d’alimentation',
    'Cheminement des câbles et distances',
    'Alimentation 230 V disponible',
    'Point de raccordement réseau',
    'Asservissement incendie à prévoir',
    'Contraintes d’accès (nacelle, horaires, zones)',
  ] },
  { key: 'video', name: 'Vidéoprotection', items: [
    'Emplacements caméras et champs de vision',
    'Hauteur de pose et type de support',
    'Éclairage, contre-jour, vision de nuit',
    'Cheminement des câbles, liaisons de moins de 90 m',
    'Switch PoE et budget de puissance',
    'Emplacement enregistreur et écran',
    'Durée d’enregistrement souhaitée',
    'Accès distant et réseau client',
    'Panneaux d’information et autorisation',
    'Besoin nacelle / PEMP',
  ] },
  { key: 'alarme', name: 'Alarme intrusion', items: [
    'Zones à protéger et points d’entrée',
    'Emplacement centrale et clavier',
    'Détecteurs de mouvement et contacts d’ouverture',
    'Sirènes intérieure et extérieure',
    'Transmission (IP, GSM)',
    'Alimentation et autonomie batterie',
    'Sources de fausses alarmes (animaux, chauffage)',
    'Utilisateurs, codes et badges',
    'Télésurveillance',
  ] },
  { key: 'reseau', name: 'Baie / réseau', items: [
    'Emplacement de la baie et hauteur utile (U)',
    'Ventilation ou climatisation du local',
    'Alimentation, onduleur, prises disponibles',
    'Brassage existant et repérage',
    'Liens cuivre et fibre à créer',
    'Chemins de câbles disponibles',
    'Mise à la terre',
    'Plan de coupure et de basculement',
  ] },
  { key: 'interphonie', name: 'Interphonie', items: [
    'Emplacement et hauteur de la platine de rue',
    'Type de pose (saillie, encastré)',
    'Commande d’ouverture (gâche, ventouse, portail)',
    'Câblage et alimentation PoE',
    'Postes intérieurs, appli ou téléphonie',
    'Répertoire des noms',
    'Éclairage et visibilité caméra',
  ] },
  { key: 'sav', name: 'SAV / dépannage', items: [
    'Symptôme constaté',
    'Tests réalisés',
    'Cause identifiée',
    'Pièces remplacées',
    'Essais de bon fonctionnement',
    'Client informé, consignes données',
  ] },
];
