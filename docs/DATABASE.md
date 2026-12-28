# Database

Database source generation, offline migration planning, target inspection and SQL
application are separate stages. The
[operational lifecycle](aws-studio-knowledge/deployment/lifecycle.md) locates them
alongside infrastructure deployment and frontend publication; completing either of
those does not apply a migration. The [Studio workbench](#studio-workbench) is a visual
interface over this same contract and migration history.

`packages/database` owns storage, migrations, connections, and the persistence API.
For agent-driven changes through GraphQL and React, start with [Data features](DATA-FEATURES.md).

## Configure PostgreSQL

Declare the application's primary database in `framework-config/databases/<id>.ts`
with `defineDatabase({ id, vpc })` and register it under `database` in
`framework.config.ts`. The declaration owns placement, database name, settings and
tags. The framework supplies the production RDS stack and local Compose supplies
PostgreSQL in development. Workloads request access by declaring
`database: true`.

The CDK composition calls `createFrameworkDatabase` from `aws-studio/cdk/rds-stack`
with the declaration and resolved deployment settings before building consuming
workloads. It uses the existing `RdsStack` deployment identity. A declaration with
an explicit `resource` still uses the application's own native CDK. Changing a
retained checkout to use the factory requires a reviewed source and framework
advance and a comparison of the old and new synths. Preserve custom native wiring
and consumers when choosing which approach to use.

The production retention policy is in
`framework-config/deployment/stateful-resources.ts`. [Retaining and referencing
PostgreSQL](#retaining-and-referencing-postgresql) covers protecting deployed
resources before teardown and selecting the retained physical database for a
later deployment.

## Source and generated artifacts

| File | Responsibility |
| --- | --- |
| `prisma/contract.prisma` | Authored PostgreSQL model/storage contract |
| `prisma.config.ts` | CLI contract/output/migration paths and database connection input |
| `prisma/migrations/` | Committed generated migration packages and snapshots |
| `src/generated/` | Ignored emitted contract JSON/types; never hand-edit |
| `src/contract-types.ts` | Projection from emitted fields to application record types |
| `src/contracts.ts` | Derived records, explicit write inputs, repository interfaces |
| `src/client.ts` | Prisma runtime and PostgreSQL driver binding |
| `src/<plural>.ts` | Ordinary application repository methods |
| `src/index.ts` | Static repository registry, derived Database type, connection cache |
| `aws-studio db:prepare-local` | Compose startup: guarded empty initialization and existing-storage verification |
| `aws-studio/database/empty-database` | Metadata-complete empty-storage check shared by startup and reviewed initialization |

Consumers import `getDatabase`, `disconnectDatabase`, and application types from
`@repo/database`. They do not import generated Prisma files or construct ORM queries.
`getDatabase(databaseConnection())` takes the settings `aws-studio/runtime/database`
resolves for a workload that declares `database: true`: the Compose Postgres locally, an IAM
login that signs a token per connection in AWS. Application writers use RDS Proxy when
enabled; otherwise they connect directly. Each connection identity (host, port, database,
login) has its own `pg` pool across warm Lambda invocations. Writer and reader pools coexist;
changing settings for an active identity is refused. `disconnectDatabase()` closes all pools.

## Writer and reader connections

Ordinary operations, OAuth reconciliation and migrations use the writer. Declare reader
access on workloads that have reads which tolerate asynchronous replication:

```ts
// framework-config/workloads/http.ts
database: { readers: true },

// Handler: both repository handles can coexist.
const writer = getDatabase(databaseConnection());
const reader = getDatabase(databaseConnection({ role: "reader" }));
```

The reader helper requires that declaration. It picks one configured replica randomly on
first use per execution environment and retains that endpoint and pool. With no replicas,
it uses the writer; development uses Compose Postgres for both roles. Replica failures
surface to the caller, without automatic writer fallback or query retries. Reads can be
stale, including immediately after a successful write. Use the writer for read-after-write
consistency, transactions and authentication. Replica connections bypass RDS Proxy.

Use `database: { readers: true, readerFallback: "refuse" }` when a workload must
have a replica. Production synthesis requires at least one replica on the
selected target. Reader calls in local Compose fail with a replica-required
diagnostic. Explicit writer calls continue to work. Reader selection controls
endpoint routing. The workload keeps its SQL login and grants.

Local Compose uses a separate PostgreSQL 16 instance on tmpfs and development login.
Rehearse a different major in a disposable app with a fresh volume and the
Compose `postgres` service override. Plan the retained volume's own upgrade
before switching its PostgreSQL major. Verify production SQL role grants in
the database qualification environment. [Compose overrides](FRAMEWORK.md#local-service-containers)

`database: { connection: "direct" }` bypasses Proxy for the writer. The existing `db-migrate`
task uses this setting; `databaseUrl()` also resolves only the declared writer. Object
options can combine, for example `{ readers: true, connection: "direct", pool: { maxConnections: 4 } }`.

Configure `defaults.database.pool` and override it with workload `database.pool`:

```ts
defaults: { database: { pool: {
  maxConnections: 10, connectionTimeoutMs: 20000, idleTimeoutMs: 30000,
} } },
```

These settings reach both local and AWS pools through framework-owned
`PRIMARY_DATABASE_POOL_OPTIONS`. Only declared readers receive `PRIMARY_DATABASE_READ_URLS`,
a JSON URL array. Do not author either variable. Each writer/reader pool has its own limit;
budget connections across concurrent Lambda environments, container replicas, migrations
and administrative access. Proxy multiplexing depends on transaction/session behavior:
session pinning can reduce its benefit. Keep TLS verification and IAM token signing per
new connection; a token belongs to the selected endpoint.

## Records and writes

Records use `ContractRow<"Project">`. The projection removes known string-timestamp
brands while preserving ordinary strings, enums, nullability, and newly added columns.
Write inputs explicitly select allowed fields; a new column is not automatically writable.
Repository rows are returned directly. Missing single-row reads/updates/deletes return null.

Timestamps use ISO strings, with automatic update behavior declared in PSL:

```prisma
updatedAt temporal.timestamptzString(6, onCreate: now, onUpdate: now) @map("updated_at")
```

Create and nonempty update execution apply these defaults. Empty updates are no-ops.
Repositories do not stamp timestamps and the string codec needs no Temporal polyfill.
The driver-based runtime is Rust-free; no binaryTargets or native query engine belongs
in a Lambda package. Pinned versions live in package.json/package-lock.json; consult
the installed Prisma references under `node_modules/@prisma/orm-postgres/skills/prisma-8/`
for the exact query, contract, and migration APIs.

## Changing storage

Run from the repository root:

```powershell
npm --workspace @repo/database run generate
npm --workspace @repo/database run migration:new -- --name <change_name>
```

Generation must precede planning. Inspect the planned SQL and commit the authored
contract plus migration package. Check renames, drops, constraints, backfills, and
whether existing rows can satisfy new required fields. Generation/planning are offline;
neither applies the migration. A no-op storage plan is valid for execution-default changes.

If planning reports `MIGRATION.PLAN_ORIGIN_UNKNOWN`, select the intended origin from
the migration graph or a reviewed ref. Each package is an edge from one storage hash
to another; branches and cycles are legal, and folder dates do not establish a current
database or an implicit planning head. `migration:list` shows those edges:

```powershell
npm --workspace @repo/database run migration:list
npm --workspace @repo/database run migration:new -- --name <change_name> --from <intendedOriginHash>
```

Confirm the origin against the intended shipped contract, relevant ref, or separately
observed database marker and physical schema. A graph tip is a useful candidate, not
proof of that choice. Do not substitute an arbitrary snapshot: an abandoned plan can
leave one outside any migration path. Review before removing abandoned artifacts.
Planning is offline, does not inspect a database, and never advances a migration ref.
Use an explicit empty origin only when creating a baseline from empty storage is intended.

Continue the source change using Data features, regenerate artifacts, and run verification.
Only then apply the reviewed migration to the explicitly selected environment:

```powershell
npm --workspace @repo/database run migration:status
npm --workspace @repo/database run db:migrate
npm --workspace @repo/database run db:verify
```

These commands use DATABASE_URL. Configuration reads process environment, root `.env`,
and optional `packages/database/.env`. Confirm the target without printing credentials.
The [production guide](PROD-DEPLOYMENT.md#database-release) explains obtaining the RDS
connection. Agents preparing application code must leave application as a separate action.

## Local database

Compose starts PostgreSQL and runs `prisma-verify` before database consumers. The service
name is retained for compatibility; its `db:prepare-local` command initializes only a
proven empty local database from the saved contract, then verifies storage. Fresh clones
need no separate database setup. Initialization uses Prisma's additive native plan and
checks absent markers, an empty migration ledger and complete metadata emptiness again
inside the locked writer transaction. Application tables, views, functions, enums,
sequences, extra user schemas and large objects prevent automatic initialization.

An existing signed database is verified without applying changes. Unknown populated
databases, pending migrations and schema drift block consumers while leaving PostgreSQL
available. Startup never adopts or signs existing objects, resets storage, applies migration
packages, prunes users or sets up test identity. In Studio, inspect
**Database → Database status → Local PostgreSQL**, then separately review and authorize
any needed migration application. Explicit reviewed empty initialization remains available
in the workbench. For terminal application,
review the intended SQL/target first, then explicitly run
`docker compose --profile database-write run --rm prisma-migrate`.
`PRISMA_LOCAL_SCHEMA_SYNC=push` selects direct `db:update` only for that explicitly invoked
write service; it is not startup behavior or a production release path.

### Development with teammates and branches

Each running development database has its own schema, marker, migration ledger and rows.
Pulling Git changes updates source and migration files; it does not update that database.
If workspace manifests or the lockfile changed, run `npm ci` and restart Studio first
so its host tooling uses the committed dependencies.
After a contract, migration or dependency change, stop and start local runtime so its
images contain the new contract and its storage check runs again. Studio invalidates an
earlier readiness result when those inputs change or PostgreSQL restarts/recreates, even
if application containers are still healthy. After an input changed, the Local runtime card shows
**Restart to apply changes** with a **Restart** button, and **Details** names the files; after PostgreSQL
itself restarted it shows **Needs attention**. Neither silently applies a pending migration.

| Local development state | What happens and how to continue |
| --- | --- |
| Fresh temporary storage | Startup creates the current saved schema and verifies it. This creates an empty application database; it cannot restore rows from a removed volume. |
| Database matches an older committed contract | Inspect Local PostgreSQL, review the unique forward migration path and SQL, authorize it, then restart runtime. While PostgreSQL runs, existing rows remain; reviewed SQL can intentionally transform or delete data. |
| Another developer added an unrelated migration branch | Legal branches and cycles stay visible without blocking a unique route to the saved contract. Competing simple routes to that destination must be resolved before local GUI application. |
| Database belongs to a newer checkout or a different branch | Startup refuses incompatible storage. Return to compatible source or use a separate Compose project/volume and host ports for the older branch. No automatic downgrade, reset or marker rewrite occurs. |
| Missing migration package/snapshot, unknown marker, or signed physical drift | Inspect and restore the intended committed history or review a repair. A matching folder date or hand-edited marker cannot establish a safe baseline. |
| PostgreSQL is reachable but the configured database/login is absent or rejected | Startup reports the retained-cluster problem. Check the Compose settings and existing databases/roles before a separately reviewed repair; changing `POSTGRES_DB`, `POSTGRES_USER` or `POSTGRES_PASSWORD` does not reinitialize an existing cluster. |
| Application was interrupted or a migration failed | Inspect the current marker, ledger and schema before reviewing again. Old write requests are never replayed automatically. |

Keep the contract, complete migration packages and content-addressed snapshots together
in Git. Source generation does not author or apply a missing migration. A local application
review binds the complete marker and ledger, exact package bytes and historical physical
schema; observed changes from another process invalidate that review before migration DDL.

For simultaneous checkouts on one host, choose a stable, unique app name at the top of
Studio and nonconflicting host ports in each checkout's `cdk-app/.env.dev`, then export its local
settings. Stop the current project before changing its project name. Studio and development
startup check Compose ownership instead of treating matching directory basenames as proof
that another checkout's containers belong to this one. Changing a project name does not transfer any rows. See
[Development](DEV-DEPLOYMENT.md#parallel-checkouts) for setup.

Orphan cleanup is a separate destructive action, never a startup dependency. After
inspecting the intended pool and affected users/projects, separately authorize
`docker compose --profile identity-cleanup run --rm prune-cognito-orphans`.
Restored rows can outlive the dev Cognito pool: after the dev stack is destroyed and
redeployed, a users row can hold a sub the new pool does not, which can never sign in
and whose email makes signing up again fail with CognitoIdentityConflictError. The
step lists the whole pool named by USER_POOL_ID with the selected AWS profile, then
deletes every users row whose sub is absent. Deleting a user cascades to the rows it
owns, such as its projects. If the pool cannot be listed (no USER_POOL_ID, expired
credentials, a deleted pool) it warns and deletes nothing. It refuses any database
other than the Compose or loopback one.

In projects with the local seed-test-user Stack Hook, run **Create** manually after
startup. It creates a missing development account and local row. Only the separate
identity-setup maintenance profile can reset an existing password. See
[Development](DEV-DEPLOYMENT.md#seed-a-development-test-account).

Database contract/generated files are excluded from Watch. Rebuild the development
image after contract changes. To author a migration with the container CLI, rebuild
first, then open a shell with `docker compose run --rm prisma-migrate sh`; its prisma/
directory is writable on the host. Execute package commands inside that shell. Starting
a shell avoids the service's default migration command, but can start its postgres dependency.
Do not run migrations merely to verify application types or schema tests.

## Commands

Prefix each with `npm --workspace @repo/database run`:

| Script | Effect |
| --- | --- |
| `generate` | Emit ignored contract artifacts |
| `migration:new -- --name <slug>` | Generate an offline migration plan |
| `migration:list` | List on-disk migrations |
| `migration:status` | Inspect pending migration status for the selected database |
| `db:migrate` | Apply migration packages |
| `db:verify` | Check the live schema and marker against the contract |
| `db:prepare-local` | Guarded Compose startup: initialize only proven empty local storage, then verify; never apply pending migrations |
| `db:schema` | Inspect the live database schema |
| `db:init` | Initialize an empty database additively and sign it |
| `db:update` | Directly synchronize storage; does not author a migration package |
| `db:prune-cognito-orphans` | Separately authorized deletion of local users absent from the dev Cognito pool, cascading owned data; never ordinary startup |
| `db:seed-test-user` | Separately authorized creation/password update of the dev test user and its local row; never ordinary startup |
| `scaffold -- <Model> --dry-run` | Preview a new owned-list/create feature; see Data features |
| `typecheck` / `test` | Check types / run offline database and scaffold tests |

There is no supported `prisma db push` workflow in this repository.

## Retaining and referencing PostgreSQL

Local PostgreSQL uses tmpfs. Stopping or replacing its container loses all rows.
Rebuilding only application containers leaves a running database intact. Save needed
data before stopping the stack. Older projects with persistent storage keep their
own lifecycle. The opt-in legacy compatibility test
`packages/aws-studio/test/cdk/database-local-persistence.test.ts` creates its own random labelled
volume, verifies records through the real framework connection helper across both
stop/start and complete container recreation, then removes only its fixtures:

```powershell
$env:FRAMEWORK_DATABASE_PERSISTENCE = 'job2-disposable'
node --import tsx --test packages/aws-studio/test/cdk/database-local-persistence.test.ts
Remove-Item Env:FRAMEWORK_DATABASE_PERSISTENCE
```

AWS PostgreSQL uses one RDS instance, optional read replicas and an optional writer
Proxy. A development deployment creates no RDS instance or VPC. Resource-specific
retention is selected per deployment mode in `framework-config/deployment/stateful-resources.ts`;
an omitted policy inherits the existing `RETAIN_STATEFUL_RESOURCES` setting. Saving
source does not update deployed policies. Review and deploy that change before
teardown, then inspect actual deployed deletion policies.

With database retention enabled, `RdsStack` retains the writer, configured replicas,
generated master secret and attachment, database security groups, subnet/parameter
groups, and its complete declared network. Keeping only the instance can strand its
data or cause stack deletion to fail. The retained network includes IPv6 associations,
routes, gateways, endpoints and client security groups, so NAT gateways and interface
endpoints can continue charging. An unretained writer still uses a final snapshot;
that snapshot is a separate restore pathway and is not a running database reference.

The supported reconnection method is an explicit `reference` in the selected
mode's `database` lifecycle policy. The public `DatabaseReference` contract and offline
validator live in the framework, `packages/aws-studio/src/deploy/stateful-references.ts`. It records exact account,
region, original deployment/StackId, immutable DB resource ID, PostgreSQL endpoint,
engine/database name, IAM login, encryption key and master-secret identities,
security groups, VPC, and all subnet/route-table identities ordered by availability
zone. Current AWS discovery and deployment preflight must establish that evidence;
a resource name or a source assertion alone does not prove ownership or availability.

Reference mode creates no replacement database, master secret, IAM SQL login or
VPC. It connects new compute to the original VPC, adds explicitly managed client
security-group admission rules and grants `rds-db:connect` only for the original
immutable DB resource ID and `app_user`. It never reads the master password. Existing
IAM authentication and the already bootstrapped `app_user` are prerequisites. The
original database and network remain externally managed: source settings do not
resize, upgrade, change backups, alter retention or adopt ownership of them.

The first supported reference path uses the direct writer. Disable Proxy and read
replicas in the selected source/input settings before review; their recovery and
ownership require separate work. Account, region, PostgreSQL major version, database
name and original network must match. Missing secrets/KMS/network dependencies,
active conflicting owners and uncertain evidence must be resolved before deployment.
References cannot attach an isolated instance through a newly created VPC.

After separately authorizing a deployment, inspect the selected migration task
destination and use the existing read-only Database workbench inspection to verify
connectivity and schema. Separately authorize a targeted query of known retained
records. Do not run migrations, initialization, seed SQL or login repairs as part
of reconnection. Those writes need their own review.

The teardown review records the primary writer's immutable RDS resource ID while
its stack still owns it. Keep the teardown ledger. Recovery compares that ID
with live RDS evidence when the ledger recorded it. Older ledgers and existing
reviewed references remain readable under the existing identity checks.

Before creating a primary writer, deployment checks the teardown ledger and
reads RDS inventory in the selected account and region. A matching writer or
unreadable evidence blocks creation and points to **Database recovery**.
Snapshot-only history with verified live absence permits a fresh writer with
independent data. Deployments that update the stack owning an existing primary
writer require a reviewed CloudFormation change set for resource changes.
Removing or replacing the writer requires a separate database lifecycle review.

CloudFormation import, snapshot restoration, permanent retained-resource deletion,
cluster/Aurora recovery and cross-account/cross-VPC moves are separate operations;
the reference path does not perform them.

## Studio workbench

`npm run studio` → **Database** offers Prisma source editing beside the diagram,
reviewed source saves, migration-graph comparisons, and offline migration planning in
a disposable workspace. Saving source, emitting application artifacts, installing a
reviewed migration package and applying it to a database remain distinct actions.

**Database status** compares a deliberately selected target with saved source, migration
history and observed physical storage. Unknown, unreachable and unsupported targets
remain unknown. The local target uses the existing literal Compose loopback port; Studio
never starts Compose for inspection. Safe operational PostgreSQL overrides remain supported;
connection-changing overrides use read-only `docker compose config` resolution and require
a unique loopback-only binding. Unresolved bindings remain unavailable. Production requires
a named account/region target and profile. **Check database task destination** reads AWS
metadata; after displaying the exact stack-owned task definition and billing, typed
**Inspect &lt;deployment&gt;** launches a billed VPC task with a database session forced read-only and private-database IAM/TLS access. The task uses its declared subnets/security groups and may receive a public IP; Studio displays the actual assignment before approval. Changes to its full launch/log descriptor invalidate review.
An old write-only task is refused as an actionable deployment prerequisite. Inspecting never
applies SQL; **Apply &lt;deployment&gt;** separately approves a second task after SQL/source review.
Task/source currency, marker/ledger identities and historical physical storage are rechecked
under the canonical PostgreSQL migration lock before DDL. No task or write runs automatically.
Local application requires a reviewed path, fresh physical historical baseline, target
identity checks and typed approval. A marker-less local target can instead request a
reviewed initialization: Studio verifies the absence of application tables, views, sequences,
functions and enum/domain types, previews Prisma's initialization SQL, and requires typing
`Initialize Local PostgreSQL`. A populated unknown target is never reset/adopted implicitly.
Production can initialize a genuinely empty target through the same reviewed additive
initializer, with distinct `Initialize <deployment>` approval. It binds full native operations,
every statement/parameter and canonical control DDL; the writer repeats empty-marker/ledger
and metadata checks inside its canonical transaction before any DDL. Empty means no extra
user schemas, relational/unmodeled objects or large-object metadata. Missing history alone
does not block a fresh schema; populated or partial unknown storage remains refused.
Redacted operation records survive restart; interrupted writes remain unconfirmed and are
never replayed. Inspect the database/ledger before another review. Stable failure codes,
execution stage and known results remain available without connection values.
Production records include the exact task ARN, request token and CloudWatch destination;
submitted tasks can outlive Studio. Unknown outcomes require read-only task/ledger inspection
before retry, never an automatic repeat. Journal locks are checkout-scoped and never removed
automatically; see the workbench guide's deliberate stale-owner recovery procedure.

The [Database workbench guide](framework-studio/database-workbench.md) describes
editor capabilities, evidence, limits and the source/artifact/database boundaries.

## Generation and verification

Root postinstall restores ignored database artifacts on normal installation. The Docker
image defers that root hook until the Prisma inputs have been copied, then generates
inside the image. CDK also has a database-generation build hook. Host dependencies and
generated database files must never overwrite image-owned files.

`npm run verify` regenerates database artifacts before checking committed GraphQL output.
Database tests cover identity reconciliation, timestamp execution defaults, derived scalar
types, and scaffold output compilation/execution. Feature schema tests execute GraphQL
against repository fakes. These tests do not establish live database migration correctness.
