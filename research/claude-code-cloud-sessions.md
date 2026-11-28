# Ce que les sessions cloud de Claude Code chargent depuis le repo

Ticket Linear : GTM-69. Recherche menée le 29 novembre 2026, sur la documentation officielle d'Anthropic et de Vercel.

Contexte : la "Agents factory" prévue dans ce repo comporte :

- une skill projet, point d'entrée qui gère l'Intake et l'orchestration ;
- deux subagents dans `.claude/agents/` : le Builder écrit dans un worktree, le Reviewer est en lecture seule ;
- des hooks projet et des règles `deny` : le Builder ne doit pas écrire `.claude/`, `CLAUDE.md`, `docs/agents/` ni `docs/adr/` ;
- le plugin `mattpocock-skills`, déclaré dans une marketplace projet de `.claude/settings.json`, épinglé au tag `v1.3.2` via `ref`.

Les subagents préchargent des skills de plugin par leur nom complet, par exemple `mattpocock-skills:tdd`. En phase 2, une personne non technique lance la factory en tapant une intention. La décision à prendre : Claude Code en local, ou une session cloud.

Niveaux de confiance :

- **Haute** : la doc officielle le dit explicitement.
- **Moyenne** : on le déduit de plusieurs passages de la doc.
- **Basse** : la doc est muette, ou seules des sources tierces en parlent.

Un test pratique est nécessaire pour toute réponse de confiance moyenne ou basse.

## Synthèse

| # | Question | Réponse courte | Confiance |
|---|----------|----------------|-----------|
| 1 | Subagents, skills, `CLAUDE.md` du repo | Oui, chargés car ils font partie du clone | Haute |
| 2 | Plugin via marketplace projet épinglée | Non : la marketplace projet n'est pas ajoutée. Le plugin passe par le compte claude.ai ou par l'organisation | Haute pour le refus, basse pour le préchargement par un subagent |
| 3 | Hooks, règles `deny`, modes | Oui, mais seulement dans une session à un seul repo, hors threads de projet. Modes possibles : Auto, Accept edits, Plan | Haute |
| 4 | Environnement, Node 24, pnpm | Node 24 absent par défaut. Un setup script ou un hook SessionStart est nécessaire | Moyenne |
| 5 | Git, branche, PR, preview Vercel | Push de branche, PR via un bouton. Le préfixe `claude/` est probable. Vercel déploie chaque push | Moyenne |
| 6 | Droits nécessaires | GitHub App installée sur l'org, connecteur GitHub activé, rôle Write et `main` protégée | Haute |
| 7 | Difficultés pour un non technique | Configuration de l'environnement, plugin à ajouter par personne, protections non chargées selon le type de session | Moyenne |

La conclusion la plus importante : **la marketplace projet épinglée par `ref` ne fonctionne pas dans une session cloud hébergée par Anthropic.** Le reste de la configuration projet arrive avec le clone.

## 1. Subagents, skills et CLAUDE.md du projet

**Réponse : oui.** Une session cloud clone le repo. Elle lit donc tout ce qui vit dans le repo :

- le `CLAUDE.md` du repo ;
- `.claude/rules/` ;
- `.claude/skills/`, `.claude/agents/` et `.claude/commands/`.

Source : https://code.claude.com/docs/en/cloud-environments, section "What carries over from your setup".

La page web le confirme pour les subagents : "Subagents defined in your repo's `.claude/agents/` load automatically." Source : https://code.claude.com/docs/en/claude-code-on-the-web.

Ce qui ne vient pas :

- les fichiers de l'utilisateur sous `~/.claude`, dont son `CLAUDE.md` personnel ;
- les plugins installés en local, au niveau utilisateur.

Un setup script peut écrire `~/.claude/CLAUDE.md` si besoin. Source : https://code.claude.com/docs/en/cloud-environments.

Exception importante : les **threads de projet** (Claude Projects) chargent moins de choses. Ils démarrent sans les serveurs de `.mcp.json`, sans les hooks et sans les règles de permission de `settings.json`. La doc dit aussi qu'ils peuvent ignorer skills, agents et commandes. Source : https://code.claude.com/docs/en/cloud-environments et https://code.claude.com/docs/en/claude-projects.

**Confiance : haute**, pour une session simple sur un seul repo. Le cas des threads de projet doit être évité pour la factory.

## 2. Plugins déclarés dans les settings du projet

**Réponse : non pour la marketplace projet.** La doc est explicite. Elle classe "Marketplaces declared in your repo's `.claude/settings.json`" comme non chargées dans un environnement hébergé par Anthropic. La session n'ajoute pas les marketplaces listées sous `extraKnownMarketplaces`. Source : https://code.claude.com/docs/en/cloud-environments.

La page des settings précise deux cas :

- Avec un seul repo, la session lit `.claude/settings.json`, mais n'ajoute toujours pas la marketplace.
- Avec plusieurs repos, elle lit seulement `enabledPlugins` et `extraKnownMarketplaces`, sans ajouter la marketplace non plus.

Source : https://code.claude.com/docs/en/settings, section "Settings in cloud sessions".

**Comment obtenir le plugin dans le cloud :**

- Chaque personne l'ajoute à son compte claude.ai, sous Customize > Plugins, puis lance une nouvelle session. Source : https://code.claude.com/docs/en/plugins/install, onglet "Cloud session".
- Sur claude.ai, "Add marketplace" accepte un repo GitHub (`owner/repo` ou une URL). Un repo privé exige la GitHub App Claude. Source : https://claude.com/docs/plugins/overview.
- Sur les plans Team et Enterprise, un Owner peut installer le plugin pour toute l'organisation. Deux options : "installé par défaut" ou "requis". Source : https://claude.com/docs/plugins/overview et https://claude.com/docs/plugins/admin.
- Un Owner contrôle aussi les sources que les membres peuvent ajouter eux-mêmes.

**Épinglage de version :** la doc claude.ai ne mentionne aucun moyen d'épingler un tag ou un `ref`. Elle décrit au contraire des mises à jour automatiques depuis la source. L'option "Sync automatically" existe pour une marketplace github.com ajoutée à la main. Le pin `v1.3.2` n'est donc pas garanti dans le cloud. Pour figer la version, deux pistes à tester :

- téléverser le plugin en `.zip` ;
- passer par la synchro d'organisation (https://claude.com/docs/plugins/org-sync).

**Préchargement par un subagent :** le champ `skills` du frontmatter précharge le contenu complet des skills, 32 au maximum. Si une skill listée manque ou est désactivée, Claude Code l'ignore et écrit seulement un avertissement dans le log de debug. L'échec est donc **silencieux**. Source : https://code.claude.com/docs/en/sub-agents.

Deux points restent sans réponse dans la doc :

- La syntaxe `plugin:skill` dans `skills` n'est pas documentée explicitement.
- Un plugin du compte apparaît sous le nom `<name>@synced`. On ne sait pas si l'espace de noms des skills reste `mattpocock-skills:tdd`.

Source : https://code.claude.com/docs/en/plugins/install.

**Confiance :** haute pour l'absence de la marketplace projet, basse pour le préchargement d'une skill de plugin synchronisé. **Test pratique nécessaire.**

## 3. Hooks, règles de permission et modes

**Réponse : oui, sous conditions.** Les hooks et les règles de permission de `.claude/settings.json` se chargent dans une session à **un seul repo**, hors threads de projet. Source : https://code.claude.com/docs/en/cloud-environments.

Ils ne se chargent pas dans deux cas :

- une session à plusieurs repos ;
- un thread de projet.

Source : https://code.claude.com/docs/en/settings.

Autres faits utiles :

- Les règles `deny` et `ask` s'appliquent tout de suite. Les règles `allow` attendent la confiance accordée au workspace (en local). Source : https://code.claude.com/docs/en/settings.
- "Deny rules block in every mode, including bypassPermissions." Source : https://code.claude.com/docs/en/permission-modes.
- Les règles `deny` des settings s'appliquent aussi aux subagents. Source : https://code.claude.com/docs/en/sub-agents.
- Si les managed settings de l'organisation activent `allowManagedPermissionRulesOnly`, les règles du repo sont ignorées. Il faut alors les mettre dans les managed settings. Source : https://code.claude.com/docs/en/claude-code-on-the-web.

**Modes de permission dans le cloud :** Auto, Accept edits et Plan. "Cloud sessions don't offer Manual or Bypass permissions." Source : https://code.claude.com/docs/en/web-quickstart.

Détails tirés de https://code.claude.com/docs/en/permission-modes :

- Les sessions cloud pré-approuvent l'édition de fichiers, quel que soit le mode.
- Elles respectent `defaultMode: "acceptEdits"` et ignorent `dontAsk` et `bypassPermissions`.
- Le mode Auto retire les règles `allow` larges, par exemple `Bash(*)` ou une règle `allow` sur `Agent`. Il garde les règles étroites.
- Le mode Auto est actif par défaut sur Team et Enterprise. Un admin peut le désactiver.
- Écrire dans un chemin protégé comme `.claude` déclenche une demande de confirmation en mode default et acceptEdits. Une règle `allow` ne l'évite pas. `.claude/worktrees/` fait exception.
- Depuis un fichier projet, `permissions.defaultMode` réglé à `auto` ou `bypassPermissions` reste sans effet. Source : https://code.claude.com/docs/en/settings.

**Subagents :**

- `permissionMode` dans le frontmatter est ignoré si la session parente tourne en acceptEdits, auto ou bypass.
- Un parent en mode Plan force le mode Plan sur le subagent.
- `isolation: worktree` crée la branche depuis la branche par défaut. Les commandes Bash restent confinées au worktree.

Source : https://code.claude.com/docs/en/sub-agents.

La page des subagents ne parle pas du cloud. Le comportement du worktree dans la VM n'est donc pas documenté.

**Confiance : haute** pour le chargement et les modes, moyenne pour le worktree du Builder dans le cloud. **Test pratique nécessaire** sur l'application réelle des `deny` au Builder.

## 4. Environnement : setup script, réseau, Node, pnpm

**Machine** (https://code.claude.com/docs/en/cloud-environments) :

- Ubuntu 24.04 x86_64, 4 vCPU, 16 Go de RAM, 30 Go de disque.
- Node 20, 21 et 22 installés sous `/opt/nodeNN`. Node 22 est dans le PATH par défaut. **Node 24 n'est pas préinstallé.**
- npm, yarn, pnpm et bun sont installés. La version de pnpm n'est pas précisée. Corepack n'est pas mentionné.
- Aussi présents : Docker, PostgreSQL, Redis, Chrome for Testing (`CHROME_PATH`), git, gh, jq, yq. La commande `check-tools` liste les versions.

**Réseau** (même source) :

- Niveau par défaut : Limited, avec "Allow package managers".
- La liste autorisée inclut `registry.npmjs.org`, les domaines npmjs et `nodejs.org`.
- GitHub passe par un proxy séparé.
- Les domaines Vercel ne figurent pas dans la liste par défaut.
- Il n'existe pas de liste autorisée au niveau de l'organisation. Un Owner peut créer un environnement partagé avec l'organisation.

**Setup script et hook SessionStart** (même source) :

- Le setup script tourne en root avant le démarrage de Claude. Il se règle dans la fenêtre de l'environnement et doit sortir avec le code 0. Les variables d'environnement ne sont pas encore posées à ce moment.
- L'environnement est mis en cache si le script finit en environ 5 minutes. Le cache expire après environ 7 jours.
- La doc recommande un hook SessionStart dans `.claude/settings.json` pour l'installation des dépendances. Il utilise `$CLAUDE_PROJECT_DIR` et teste `CLAUDE_CODE_REMOTE=true` pour ne tourner que dans le cloud. Délai maximum du hook : 600 secondes.
- Rappel : ce hook ne tourne pas dans une session à plusieurs repos ni dans un thread de projet.

**Limites de temps :** une commande Bash dure 2 minutes par défaut au premier plan, jusqu'à 10 minutes. Elle peut ensuite continuer 30 minutes en arrière-plan. `BASH_DEFAULT_TIMEOUT_MS` modifie ce délai. Une VM inactive se met en pause, puis peut être récupérée. Source : https://code.claude.com/docs/en/cloud-environments.

**Application à ce repo (déduction) :**

- `package.json` exige `"engines": {"node": "24.x"}` et épingle `"packageManager": "pnpm@10.28.2"`.
- Il faut donc installer Node 24 depuis `nodejs.org`, qui est autorisé, puis l'ajouter en tête du PATH.
- Il faut ensuite activer corepack, ou installer pnpm 10.28.2.
- `pnpm install` devrait joindre `registry.npmjs.org`.
- `pnpm check`, `pnpm typecheck` et `pnpm test:run` devraient alors passer dans les limites de temps.
- Les tests e2e Playwright peuvent demander des navigateurs. Chrome for Testing est fourni, Playwright reste à vérifier.
- Node 24 dans la VM ne sert qu'aux vérifications locales. Vercel construit avec le réglage Node de son propre projet.

**Confiance : moyenne.** L'absence de Node 24 est sûre. La disponibilité de corepack et de pnpm 10 reste à confirmer. **Test pratique nécessaire.**

## 5. Git : branche, PR, preview Vercel

**Déroulé** (https://code.claude.com/docs/en/web-quickstart) :

1. Clone du repo.
2. Setup script.
3. Configuration du réseau.
4. Travail de Claude.
5. Push d'une branche.

Chaque tâche a sa propre session et sa propre branche. L'utilisateur relit le diff dans la carte Changes et commente les lignes. Il clique ensuite sur "Create PR", ou crée un brouillon.

**Proxy GitHub** (https://code.claude.com/docs/en/cloud-environments) :

- Les vrais identifiants restent hors de la VM. Le client git utilise un identifiant à portée limitée.
- Le proxy refuse la suppression de branche et le push d'autre chose qu'une branche, par exemple un tag.
- La doc dit que le proxy "doesn't limit which branches a push can update" et renvoie aux rulesets GitHub.
- GraphQL est bloqué : `gh pr` et `gh issue` échouent. Il faut passer par `gh api` en REST ou par les outils GitHub intégrés.
- Les commits portent un trailer `Claude-Session:`. Le corps des PR inclut l'URL de la session. `attribution.sessionUrl: false` retire les deux.

**Nom de branche : la doc officielle est muette.** Plusieurs sources tierces décrivent pourtant une restriction. Selon elles, le push vers une branche qui ne commence pas par `claude/` échoue en 403. Ce sont des issues et des billets de blog, pas une source primaire. Exemples :

- https://github.com/anthropics/claude-code/issues/11153
- https://claudeissues.com/issue/24535-allow-pushing-to-the-task-assigned-branch-not-just-claude-branches

Cela contredit en apparence la phrase du proxy citée plus haut. Il faut donc partir de l'hypothèse `claude/<nom>` et la vérifier. **Confiance : basse.**

**Preview Vercel** (https://vercel.com/docs/git/vercel-for-github) :

- "Vercel for GitHub will deploy every push by default", sur toutes les branches.
- Une autorisation n'est demandée que pour une PR venant d'un fork.
- Une branche poussée par la session cloud sur le repo d'origine déclenche donc une preview.
- La doc ne dit rien sur un auteur de commit absent de l'équipe Vercel. Ce point reste à tester.

**Confiance : moyenne** pour l'ensemble. **Test pratique nécessaire** sur le nom de branche et la preview.

## 6. Ce qu'il faut côté utilisateur et côté organisation

**Fait donné par l'utilisateur :** chaque personne d'Ocobo a déjà un accès à Claude Code et un compte GitHub. Les plans et les sièges n'ont donc pas été étudiés.

Droits nécessaires au niveau du repo et de l'organisation :

1. **GitHub App Claude installée sur l'organisation `ocobo-revops`**, avec accès au repo `website`. Un Owner de l'organisation GitHub doit souvent approuver l'installation. Sans elle, aucun repo n'apparaît. Source : https://code.claude.com/docs/en/web-quickstart.
2. **Connecteur GitHub activé** par un Owner Claude, sous Organization settings > Connectors (plans Team et Enterprise). Source : https://code.claude.com/docs/en/web-quickstart.
3. **Politique `allow_remote_sessions` active** pour l'organisation Claude. Source : https://code.claude.com/docs/en/claude-code-on-the-web.
4. **GitHub App plutôt que `/web-setup`.** `/web-setup` envoie le token `gh` de l'utilisateur à Anthropic. Sur Team et Enterprise, il exige qu'un Owner active Quick setup. Ce token peut aussi manquer du scope `workflow`. La GitHub App est requise pour Auto-fix et pour les projets. Source : https://code.claude.com/docs/en/claude-code-on-the-web.
5. **Push sans merge :** donner le rôle Write sur le repo, et protéger `main` par une règle de branche ou un ruleset, avec une PR et une revue obligatoires. Le proxy ne limite pas les branches. La protection doit donc vivre sur GitHub. Source : https://code.claude.com/docs/en/cloud-environments. Un ruleset peut aussi n'autoriser que `claude/*` pour ces comptes.
6. **Plugin `mattpocock-skills`** : un Owner l'installe pour l'organisation en mode "requis", ou chaque personne l'ajoute à son compte (voir question 2).

**Confiance : haute.**

## 7. Où une personne non technique va bloquer

- **Environnement à configurer.** Node 24 manque. Un setup script ou un environnement partagé préparé par un Owner est nécessaire. Sinon, l'échec arrive avant le premier message.
- **Durée du setup.** Au delà de 5 minutes environ, le cache ne se fait pas et les sessions semblent figées. Source : https://code.claude.com/docs/en/web-quickstart, section troubleshooting.
- **Plugin absent sans erreur visible.** Si le plugin n'est pas sur le compte, les subagents démarrent sans leurs skills. Rien ne s'affiche (question 2).
- **Mauvais type de session.** Un thread de projet ou une session à plusieurs repos perd les hooks et les règles `deny`. La protection du Builder disparaît sans avertissement.
- **Demandes de confirmation.** En Accept edits, toute écriture dans `.claude` pose une question. Une personne non technique ne saura pas quoi répondre. Le mode Auto peut aussi être désactivé par un admin.
- **Commandes absentes.** Les commandes qui exigent le terminal, comme `/resume`, ne sont pas disponibles. `/config` ouvre Settings > Code. Source : https://code.claude.com/docs/en/claude-code-on-the-web.
- **Session expirée.** Les subagents et les commandes en cours sont perdus. Source : https://code.claude.com/docs/en/claude-code-on-the-web.
- **Limites partagées.** Les sessions cloud consomment les mêmes limites d'usage que le reste du compte. Source : https://code.claude.com/docs/en/claude-code-on-the-web.
- **Outils `gh` limités.** `gh pr` échoue à cause de GraphQL. La factory ne doit pas en dépendre.
- **Création de PR.** Le bouton "Create PR" reste une action humaine dans l'interface. C'est simple, mais il faut l'expliquer.

**Confiance : moyenne.** Ces points viennent de la doc, mais leur poids réel pour un utilisateur demande un essai.

## Tests pratiques à mener

1. Vérifier que la marketplace projet épinglée est absente dans le cloud. Vérifier que l'ajout du plugin via le compte claude.ai fonctionne, et quelle version arrive.
2. Vérifier que `mattpocock-skills:tdd` se résout pour un plugin synchronisé. Vérifier si le préchargement par un subagent marche ou échoue en silence.
3. Installer Node 24, corepack et pnpm 10.28.2 par setup script. Lancer `pnpm install`, `pnpm check`, `pnpm typecheck` et `pnpm test:run`, en mesurant le temps.
4. Vérifier que les règles `deny` et les hooks s'appliquent dans le cloud, y compris au Builder dans son worktree.
5. Comparer Auto et Accept edits. Compter les demandes de confirmation sur chemin protégé.
6. Relever le nom de branche choisi par la session. Tester un push hors `claude/`. Tester le push sans droit de merge sous un ruleset GitHub.
7. Vérifier que la preview Vercel se déclenche sur la branche poussée. Vérifier que l'auteur du commit ne bloque pas le déploiement.
8. Confirmer qu'un Owner doit approuver la GitHub App et activer le connecteur GitHub.

## Sources

- https://code.claude.com/docs/en/cloud-environments
- https://code.claude.com/docs/en/claude-code-on-the-web
- https://code.claude.com/docs/en/web-quickstart
- https://code.claude.com/docs/en/settings
- https://code.claude.com/docs/en/sub-agents
- https://code.claude.com/docs/en/permission-modes
- https://code.claude.com/docs/en/plugins/install
- https://claude.com/docs/plugins/overview
- https://vercel.com/docs/git/vercel-for-github
- Sources tierces, pour le préfixe `claude/` seulement : https://github.com/anthropics/claude-code/issues/11153, https://claudeissues.com/issue/24535-allow-pushing-to-the-task-assigned-branch-not-just-claude-branches
