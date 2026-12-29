# @idearium/cli

This file is a history of the changes made to @idearium/cli.

## Unreleased

### Added

-   Filter Docker Compose logs by level with `c dc logs [service] --level error` ([#4](https://github.com/idearium/cli/issues/4)).

## v6.2.0 - 2026-10-27

### Added

-   The secrets contract: a `secrets` block in `c.js` (services, a sibling `shared` block for keys whose GSM ids carry no service segment, and `dev` build-time consumers) that becomes the single source of truth for secret-shaped manifests. With a contract present, `c kc manifests|apply|start` generate SecretProviderClasses, SecretSyncs, the secret-sync ServiceAccount (deployed environments) and local Secrets (1Password references); a conflicting committed file is a hard error. Without a contract, manifest behaviour is unchanged.
-   `c op get|set` and `c secrets get|push|add|verify|ls|consumers|init`. Values are only ever displayed as truncated hashes (`--plaintext` is terminal-gated and agent-blocked with a discouraged `--force`); writes flow through stdin pipes; `push` verifies its GSM readback by hash; `add` is ordered, idempotent and rollback-safe across c.js, 1Password and GSM and never touches the cluster; `consumers` gates deletions and annotates each consuming function with the env parsed from its name; `init` drafts a contract from existing declarations (warm 1Password session required), binding `shared.opItem` and removing legacy duplicates by comparing value hashes.
-   `opItem` references (`services.<name>`/`dev`, one hop) so each 1Password item id appears exactly once in the contract. Services resolve (or create) their item lazily by title; the `shared` block never auto-creates.
-   Friendly credential pre-flights: commands that need 1Password, gcloud or kubectl fail fast with actionable re-authentication errors instead of raw tool output.
-   The cli owns the 1Password session lifecycle: `c op session` signs in and stores the raw session token at `~/.local/state/idearium/op-session` (`0600`, enforced on overwrite), and `c op cmd [command...]` runs any `op` command with that session passed via `--session` (exit code propagates). Every internal `op` invocation (`c op get|set`, `c secrets *`, `c kc` template injection) passes the session the same way, so no `OP_SESSION_<account>` env var name is guessed anywhere; an exported `OP_SESSION_idearium` still takes precedence for `eval $(op signin)` users.
-   `c secrets verify` prints a headed section per check phase with output streaming as each check runs, prefetches its data in bulk (one 1Password item fetch per item, one GSM list, bounded-concurrency GSM reads, one kubectl fetch per secret), and reports function bindings referencing deleted GSM secrets (`MISSING`), contract drift (`STALE`) and cross-env misbindings (`MISBOUND`).

### Fixed

-   c.js contract edits are anchored to `secrets.services` and verified after writing: `c op set` and `c secrets add` previously matched the first `name: {` block anywhere in `c.js`, silently editing a same-named docker location instead of the contract service. Every edit is now re-parsed from disk and rolled back when it does not land in the contract.
-   Generating local Secret manifests for unbound owners (a service without an `opItem`, or an unbound `shared` block) embedded a literal `null` as the secret value; generation now fails with a remedy instead.
-   `c op get` no longer creates 1Password items for unbound services (reads never create; write paths still resolve-or-create).
-   A bare or invalid `--length`/`--type` on `c op set --generate` and `c secrets add --generate` failed with a raw crypto error (`NaN`); both now fail with usage hints.
-   `c secrets verify` now compares each synced Kubernetes Secret's value hash against GSM (hashes were previously displayed with a hard-coded `ok`, so drifted values still reported `VERIFIED`).
-   `c op cmd` and `c kc cmd` now dispatch with the verbatim argv: commander's git-style dispatch re-parsed subcommand args at every layer first, silently dropping `--` and unknown options (breaking e.g. `c op cmd run -- sh -c ...` and `c kc cmd` commands carrying kubectl flags).

## v6.1.0 - 2026-09-16

### Added

-   Support for 1Password secret references (`op://`) within Kubernetes manifest templates. Templates are rendered first, and then references (which must be bare, not `{{ }}` wrapped) are resolved with `op inject` (only when present), so secret values never flow through the template engine. `type: secret` services can use `stringData`, which is base64 encoded into `data` within the compiled manifest. When references are present, the 1Password cli is authenticated up front (`op whoami`), halting with a friendly signin message otherwise.
-   Compiled secret manifests are now written with `0600` permissions, and removed after they've been applied to Kubernetes (`c kc start`, `c kc apply`) or when `c skaffold dev` exits (new `c kc secrets-clean` command, quiet via `-q`). Failures to remove a compiled secret (i.e. permission errors) are surfaced rather than silently ignored. This only applies to the local environment; other environments are unaffected. `c kc manifests` intentionally leaves the compiled files in place, as its output is its purpose.

### Changed

-   `c skaffold dev` now halts when manifest compilation fails, rather than continuing into skaffold with stale compiled manifests.

## v6.0.0 - 2026-04-21

### Removed

-   Removed support for Yarn.

### Changed

-   Re-release of v5.2.0 and v5.2.1 with a breaking change version number.

## v5.2.1 - 2026-04-21

### Changed

-   Support for linux dev machines.

## v5.2.0 - 2026-04-21

### Added

-   Support for linux dev machines.

## v5.1.0 - 2024-02-21

### Changed

-   Now using MongoDB 7.
-   Re-release of v4.4.0-beta.3.

### Added

-   `c d image prune` command.
-   Incorporated v5.0.1.

### Fixed

-   Fixed issue with `set-value` usage.

## v5.0.1 - 2022-08-09

### Fixed

-   Now using import to use the execa ESM module.

## v5.0.0 - 2022-08-09

### Changed

-   Version bumped all dev dependencies.
-   Removed gulp and gulp-replace.

## v4.4.0-beta.3 - 2022-08-04

### Added

-   `c ts` commands.
-   `c ds` commands.

### Changed

-   `c mk ip` now retrieves the IP of your Minikube machine on tailnet as configured with `c ds handle set`, or `c ds mk set`.

## v4.4.0-beta.2 - 2022-08-02

### Changed

-   Added more CPU and memory when starting Minikube.

## v4.4.0-beta.1 - 2022-08-02

### Changed

-   Updated `c mk start` to use the Docker driver.

## v4.3.0 - 2022-08-02

### Added

-   Supporting a new `c.js` format for database information. `host` and `port` can be replaced with `address` in the format `mongodb+srv://domain`.

## v4.2.0 - 2022-05-09

### Changed

-   Added `-s` flag to `c kc build` to enable building Docker locations sequentially.
-   Added `-c` flag to `c kc build` to enable building Docker locations concurrently
-   Added a deprecation message for `c kc build` without either `-s` or `-c`.

## v4.1.4 - 2022-03-10

### Changed

-   Pinning `c mk start` to Kubernetes v1.20.7 (due to compatibility issues with Helm ingress and later version of Kubernetes).

## v4.1.3 - 2021-11-05

### Added

-   `--build-arg` flag to build related commands.

### Fixed

-   Fixed skaffold builds.

## v4.1.2 - 2021-08-04

### Added

-   A `-l` flag to `c hosts` to only return the last entry if multiple exist.
-   `c mongo` commands now use the `-l` flag with `c hosts`.

## v4.1.0 - 2021-06-02

### Added

-   `c sdp` commands.
-   `c mk ssh` command.

### Changed

-   Removed deprecated `$IMAGES` env variable with `$IMAGE`.

## v4.0.1 - 2020-12-17

### Fixed

-   Fixed shelljs in node14+.

## v4.0.0 - 2020-05-06

### Changed

-   Split up the mongo port again.

### Fixed

-   Fixed downloading a single collection.

## v3.3.2 - 2020-04-29

### Changed

-   Run prettier across all files.

## v3.3.1 - 2020-04-28

### Fixed

-   Fixed `c mk start` for newer kubernetes environments.

### Changed

-   `c mk docker-env` now uses the zsh shell.

## v3.3.0 - 2020-04-28

### Added

-   Added a new version bump commands.

## v3.2.0 - 2020-04-21

### Added

-   Added a new build workflow.

## v3.1.0 (8 August 2019)

-   Improved command.
-   Bug fixes.

### Improved command

-   The path property (from `c.js) used by`c d build <location>` has been deprecated.
-   `c d build <location>` now prefers `context` and `file` properties, rather than `path`.

### Bug fixes

-   Updated `c skaffold dev` to a bash command (works better with CTRL + C).

## v3.0.3 (8 August 2019)

-   Bug fixes.

### Bug fixes

-   Removed some unnecessary console output.

## v3.0.3 (7 August 2019)

-   New commands.

### Improvements

-   Added the `c kc manifests` command.
-   Added the `c skaffold dev` command.

## v3.0.2 (5 August 2019)

-   Improved commands.
-   New commands.

### Improvements

-   `c kc build` now accepts a `-t` option to provide a tag.
-   Added the `c skaffold build` command.

## v3.0.1 (28 May 2019)

-   Bug fixes.
-   Improved command.

### Bug fixes

-   The `c mongo download`, `c mongo import` and `c mongo sync` now actually work when the database name is different between servers.

### Improvements

-   Added support for a `-p` on all `c mk` commands to support Minikube profiles.

## v3.0.0 (7 May 2019)

-   Improved commands.
-   Breaking changes.

### Breaking changes

-   `c mongo download`, `c mongo import` and `c mongo sync` now support a more flexible definition in `c.js` files.

## v2.1.3 (7 May 2019)

-   Improved commands.

### Improvements

-   `c mongo download`, `c mongo import` and `c mongo sync` now support a `collection` argument to act only on a specific collection.

## v2.1.2 (7 May 2019)

-   Locked down the mongo version.

## v2.1.1 (30 April 2019)

-   Improved command.

### Improvements

-   Add `<location>` to `c kc stop` allowing you to stop a specific Kubernetes location. Defaults to `all` so it's a backwards compatible improvement.

## v2.1.0 (2 April 2019)

-   New workflow.
-   Improved commands.

### Improvements

-   Added a new workflow, `start`. Used to start the project.
-   `c workflow list` now shows all workflows and indicates those that aren't available.
-   `c workflow list` now shows any errors a workflow is producing.

## v2.0.0

-   New and renamed workflows.

### Improvements

-   Added a new workflow, `restart`. Used when switching between multiple PR branches on the same project.

### Breaking changes

-   Renamed `cli-init` to `cli`.
-   Renamed `project-init` to `init`.

## v1.1.1

-   Halved the minikube memory requirements to 4096MB.

## v1.1.0

-   New commands.

### Improvements

-   Added `c kc ngrok` to support exposing Kubernetes services to the world using Ngrok.

## v1.0.0

-   New commands.
-   New concept.

### Improvements

-   Added `c mk delete`, `c mk hosts`, `c mk ip`, `c mk start`, `c mk stop` and `c mk restart` to control Minikube.
-   Added `c hosts add`, `c hosts get` and `c hosts remove` to help with easy hosts management.
-   Added `c project env ls`, `c project env get` and `c project env set`, `c project init`, `c project name`, `c project organisation`, `c project prefix` to help with project environment management.
-   Added a `c d build` command.
-   Added `c kc apply`, `c kc build`, `c kc clean`, `c kc cmd`, `c kc context`, `c kc context get`, `c kc context set`, `c kc deploy`, `c kc logs`, `c kc pod`, `c kc secret`, `c kc start`, `c kc stop` and `c kc test` commands to help with kubectrl.
-   Added `c gc cmd` and `c gc create` commands to help with gcloud.
-   Added `c fs symlink` commands to help with the file system.
-   Added the concept of a workflow, allowing project specific needs for predefined workflows. Current workflows are `project-init` and `cli-init`.
-   Added `c workflow list` and `c workflow [cmd]` commands to help with project operation.

## v1.0.0-alpha.12

-   New command.
-   New concept.

### Improvements

-   Added a `c npm proxy <location> [cmd...]` command to proxy NPM commands to certain configured NPM locations within your project. Also supports `all` inplace of `<location>` to proxy against multiple locations in sequence.
-   Added a `c yarn proxy <location> [cmd...]` command which works exactly like `c npm proxy` but uses Yarn instead.
-   Added the concept of a configuration, allowing project specific configuration for certain aspects of the Idearium cli.

## v1.0.0-alpha.11

-   Minor improvements.
-   New commands.

### Improvements

-   Updated all commands to output an error and show the command help, if you try and run a command that doesn't exist.
-   `c dc rebuild <service>` will now always recreate containers.
-   Added the `--remove-orphans` to all `c dc down` command, as standard.
-   Added `c npm auth` to retrieve an NPM auth token from `~/.npmrc`.

## v1.0.0-alpha.10

-   New commands.
-   Updated commands.

### Improvements

-   Added `c dc rebuild [service]` to run `docker-compose build [service] && docker-compose up -d [service]`.
-   Added an optional `<service>` argument and if used, `docker-compose logs` will be limited to that service.

## v1.0.0-alpha.9

-   Bug fix.

### Fixes

-   Fixes `c dc env file` errors when a `.env` file doesn't exist.

## v1.0.0-alpha.8

-   Bug fix.

### Fixes

-   Updated the logic for `c dc env file` so that it produces more consistent results.

## v1.0.0-alpha.7

-   Improvements.

### Improvements

-   `c dc env file` now requires you provide, in addition to `./devops/templates/.env.tmpl` a `./devops/templates/.env.defaults` file, for a list of default values to provide to the template. Example files below.

**`.env.tmpl`**

```
COMPOSE_PROJECT_NAME={{COMPOSE_PROJECT_NAME}}
COMPOSE_FILE={{COMPOSE_FILE}}
```

**`.env.defaults`**

```
COMPOSE_PROJECT_NAME=cp
COMPOSE_FILE=docker-compose.yml
```

## v1.0.0-alpha.6

-   New commands.

### Improvements

-   Added `c d ps` to run `docker ps`.
-   Added `c d images` to run `docker images`.
-   Added `c d clean images` to remove unused Docker images.
-   Added `c d clean containers` to remove unused Docker containers.

## v1.0.0-alpha.5

-   Minor improvements.

### Improvements

-   Updated `c dc env file` to work more like the original from `c.sh`. If you pass `reset` it will reset the `COMPOSE_FILE` entry to be `docker-compose.yml`. If you pass `show` and the `docker-compose.show.yml` file exists, it will set the `COMPOSE_FILE` entry to be `docker-compose.yml:docker-compose.show.yml`.

## v1.0.0-alpha.4

-   Bug fix release.

### Bugs

-   Fixed an issue with `package.json`.

## v1.0.0-alpha.3

-   First published version of the cli.
