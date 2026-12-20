# Information des familles — données personnelles

**Application :** Petite pousse  
**École :** [nom de l’école]  
**Version du document :** 9 novembre 2026  
**Document à remettre aux familles et à publier à l’adresse :** [URL à compléter]

> **Version de travail — ne pas diffuser en l’état.**
>
> Compléter les champs entre crochets et faire valider le document par le DPO
> académique ou le service juridique compétent avant diffusion.

## En résumé

- Les données pédagogiques de votre enfant restent sur l’appareil de
  l’enseignante. Elles ne sont pas envoyées vers un serveur applicatif.
- L’application ne crée aucun compte et n’utilise ni publicité ni mesure
  d’audience.
- La photo de réussite est **facultative** : une réussite peut être enregistrée
  sans photo.
- Vous pouvez exercer vos droits en contactant l’école.

## 1. Qui est responsable du traitement ?

Le responsable du traitement est :

- **[nom de l’école / de la commune / de l’établissement]**
- **[adresse postale]**
- Représenté(e) par : **[nom et fonction]**
- Contact : **[adresse e-mail]** — **[téléphone]**

Le délégué à la protection des données (DPO) compétent est :

- **[nom du DPO ou DPO académique]**
- **[adresse e-mail]**
- **[adresse postale]**

> La qualité exacte de responsable de traitement doit être confirmée avec le DPO
> académique ou le service juridique compétent.

## 2. Quelles données sont traitées ?

| Catégorie | Exemples | Caractère |
| --- | --- | --- |
| Identification de l’élève | Prénom, initiale du nom, section PS/MS/GS | Nécessaire au suivi |
| Suivi pédagogique | Objectifs validés, dates, domaine, niveau | Nécessaire au suivi |
| Contexte de classe | École, classe, année scolaire, prénom de l’enseignante | Nécessaire au suivi |
| Photo de réussite | Photo prise en classe et vignette associée | Facultative |
| Bilan | Aperçu HTML, PDF et nom du fichier exporté | Nécessaire à l’édition du bilan |
| Données techniques | Adresse IP, date et heure, type de navigateur dans les journaux de l’hébergeur | Nécessaire au fonctionnement et à la sécurité |

L’application ne collecte pas de données de santé, de données bancaires, de
données de géolocalisation ni de données de connexion à des réseaux sociaux.

## 3. Pourquoi ces données sont-elles traitées ?

| Finalité | Base légale |
| --- | --- |
| Suivre les compétences acquises et préparer les bilans pédagogiques | Mission d’intérêt public de l’école (article 6.1.e du RGPD) |
| Gérer la classe, les élèves et les dossiers | Mission d’intérêt public de l’école |
| Illustrer une réussite par une photo | Mission d’intérêt public (article 6.1.e du RGPD) ; la photo reste facultative et peut être refusée |
| Éditer et transmettre le bilan aux familles | Mission d’intérêt public et relation école-familles |
| Assurer la sécurité et le fonctionnement du service | Mission d’intérêt public et obligation de sécurité (articles 6.1.e et 32 du RGPD) |

Aucune donnée n’est utilisée pour de la publicité, du profilage ou une décision
automatisée. La photo n’est ni publiée sur Internet ni diffusée à des tiers.

## 4. La photo est-elle obligatoire ?

**Non.** L’enseignante peut valider une réussite sans photo. Le refus d’une
photo ne prive pas l’élève du suivi pédagogique ni de son bilan.

L’autorisation d’utiliser l’image de l’enfant est distincte du présent
traitement. L’école applique les règles en vigueur et recueille les
autorisations nécessaires lorsqu’une image est destinée à être diffusée.

## 5. Qui peut accéder aux données ?

- L’enseignante de la classe et, le cas échéant, les personnels de l’école
  habilités pour le suivi pédagogique.
- Les familles, pour les informations concernant leur propre enfant.
- L’hébergeur **Vercel Inc.** pour les seuls journaux techniques de connexion
  nécessaires au fonctionnement et à la sécurité du service.

Les données pédagogiques et les photos ne sont pas vendues, louées ni cédées à
des partenaires commerciaux.

## 6. Où sont stockées les données et pendant combien de temps ?

Les données pédagogiques sont stockées localement dans le navigateur de
l’appareil utilisé par l’enseignante, via IndexedDB. Les sauvegardes ZIP et les
PDF sont enregistrés dans les espaces de téléchargement ou de partage choisis
par l’utilisateur.

Durées de conservation :

| Donnée | Durée prévue |
| --- | --- |
| Données de suivi et dossiers élèves | [durée à fixer par l’école, par exemple jusqu’à la fin de l’année scolaire N+1] |
| Photos de réussite | Supprimées avec la réussite ou le dossier de l’élève, ou selon la durée fixée ci-dessus |
| Sauvegardes ZIP | [durée à fixer par l’école] |
| Journaux techniques de l’hébergeur | Selon la politique de conservation de Vercel |

La suppression d’un élève dans l’application efface son dossier, ses réussites
et ses photos de l’appareil. Les sauvegardes déjà exportées doivent être
supprimées séparément par l’école.

## 7. Hébergement et transferts

L’application est un site statique hébergé par **Vercel Inc.** Aucune donnée
pédagogique, aucun dossier élève et aucune photo ne sont transmis à cet
hébergeur : ils restent sur l’appareil de l’enseignante.

Vercel peut traiter des journaux techniques de connexion (adresse IP, date et
heure, type de navigateur) pour assurer la sécurité et le bon fonctionnement du
service. Les engagements de Vercel en matière de protection des données sont
décrits dans ses documents contractuels :

- Politique de confidentialité : <https://vercel.com/legal/privacy-policy>
- Accord de traitement des données : <https://vercel.com/legal/dpa>

Aucun transfert de données pédagogiques vers un pays tiers n’est réalisé par
l’application.

## 8. Cookies et stockage local

L’application n’utilise pas de cookies publicitaires ni d’outil de mesure
d’audience.

Elle utilise :

- **IndexedDB** pour stocker les élèves, les réussites, les photos et les
  réglages sur l’appareil ;
- **localStorage** pour mémoriser que la notice de confidentialité a été lue et
  la préférence d’affichage (thème clair, sombre ou comme l’appareil) ;
- le **cache du service worker** pour permettre le fonctionnement hors ligne.

Ces stockages sont nécessaires au fonctionnement de l’application et ne servent
pas à suivre la navigation à des fins publicitaires.

## 9. Quels sont vos droits ?

Vous disposez des droits suivants sur les données de votre enfant :

- **accès** aux données ;
- **rectification** des données inexactes ;
- **effacement** des données ;
- **limitation** du traitement ;
- **opposition** au traitement ;
- **portabilité** des données fournies.

Pour exercer ces droits, contactez l’école :

- **[adresse e-mail]**
- **[adresse postale]**
- **[téléphone]**

Une réponse vous sera apportée dans un délai maximal d’un mois. Une pièce
d’identité peut être demandée en cas de doute raisonnable sur l’identité du
demandeur.

Si vous estimez que vos droits ne sont pas respectés, vous pouvez introduire une
réclamation auprès de la CNIL :

- **En ligne :** <https://www.cnil.fr/fr/plaintes>
- **Adresse postale :** CNIL, 3 place de Fontenoy, TSA 80715,
  75334 Paris CEDEX 07
- **Téléphone :** 01 53 73 22 22

## 10. Comment les données sont-elles protégées ?

- Les données restent sur l’appareil de l’enseignante et ne transitent pas par
  un serveur applicatif.
- L’accès à l’appareil doit être protégé par un code ou une authentification.
- Les sauvegardes peuvent être chiffrées par un mot de passe
  (AES-256-GCM). **Sans ce mot de passe, la sauvegarde est définitivement
  illisible.**
- Les sauvegardes non chiffrées contiennent des données personnelles et des
  photos : elles doivent être conservées dans un lieu protégé et supprimées
  après usage.
- Le site est servi en HTTPS.

En cas de violation de données susceptible d’engendrer un risque élevé pour les
droits et libertés des personnes, l’école informe la CNIL et les familles
concernées dans les conditions prévues par le RGPD.

## 11. Mise à jour de cette information

| Date | Version | Modification |
| --- | --- | --- |
| 9 novembre 2026 | 0.1 | Rédaction initiale à valider |
| 20 décembre 2026 | 0.2 (brouillon) | Mention de la préférence de thème locale |

## 12. À compléter avant diffusion

- [ ] Nom, adresse et coordonnées de l’école.
- [ ] Identité et coordonnées du responsable de traitement.
- [ ] Coordonnées du DPO académique.
- [ ] Durées de conservation des dossiers, photos et sauvegardes.
- [ ] URL de publication de cette information.
- [ ] Validation par le DPO académique ou le service juridique.
- [ ] Remise aux familles selon le canal retenu par l’école.
