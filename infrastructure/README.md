# Timer App – Infrastructure

Terraform configuration for the GCP/Firebase project behind the Timer App.

- **GCP project**: `timerapp-2997d` (number `341637730794`)
- **Repository**: `cemakpolat/timer-app`
- **Region**: `us-central1`

Application code is **not** deployed by Terraform. CI (`.github/workflows/deploy.yml`) deploys
it with the Firebase CLI:

| What | How |
|------|-----|
| Realtime Database rules (`database-rules.json`) | `firebase deploy --only database` |
| Cloud Functions (2nd gen, `functions/`) | `firebase deploy --only functions` |
| Web app (`build/`) | `firebase deploy --only hosting` |

Terraform manages the supporting project setup: enabled APIs, the Firebase web app and its
config outputs, the Firebase storage bucket, Workload Identity Federation for GitHub Actions and
the CI service account with its IAM roles.

## Files

| File | Contents |
|------|----------|
| `providers.tf` | Providers and the remote state backend (GCS) |
| `services.tf` | Enabled Google APIs |
| `firebase.tf` | Firebase web app, storage bucket, web config outputs |
| `workload-identity.tf` | WIF pool/provider for GitHub Actions, `github-actions` service account |
| `iam-and-sa.tf` | Roles of the `github-actions` CI service account |
| `variables.tf`, `terraform.tfvars` | Inputs (non-secret project settings only) |
| `removed.tf` | `removed` blocks: resources Terraform should forget without destroying |
| `.terraform.lock.hcl` | Provider lock file (tracked) |

`.terraform/`, `*.tfstate*` and plan files are generated and ignored by git.

### Removed leftovers (roadmap 2.5)

The scheduled functions (`activateScheduledRooms`, `scheduledRoomCleanup`,
`scheduledUserCleanup`) use `onSchedule` from `firebase-functions/v2`; the Firebase CLI creates
their Cloud Scheduler jobs (`firebase-schedule-*`) itself. These Terraform resources were left over
from the old Pub/Sub-triggered 1st gen function and were removed (the next apply deletes them):

- Pub/Sub topic `cleanup-topic` and Cloud Scheduler job `cleanup-scheduler`
- artifact bucket `timerapp-2997d-artifacts` and the uploaded `functions/cleanup.zip`
- service account `ci-deployer@…` (unused; CI uses `github-actions@…`) and its role bindings
- service account `timer-app-function@…` (unused; functions run as the default compute
  service account) and its role bindings
- `iam-and-sa-new.tf`, which granted the same roles to `github-actions@…` a second time

The Pub/Sub API and the duplicate `iam_api` service resource are only dropped from state (see
`removed.tf`), not disabled.

## Remote state

State lives in the GCS bucket **`gs://timerapp-2997d-tfstate`** under the prefix
`terraform/state` (see the `backend "gcs"` block in `providers.tf`). The GCS backend locks the
state during plan/apply, so CI runs and local runs cannot overwrite each other.

The bucket is deliberately **not** managed by this Terraform configuration (it has to exist
before `terraform init`).

### One-time bootstrap

CI does this automatically: the "Bootstrap Terraform state bucket" step in
`.github/workflows/deploy.yml` runs while `terraform/state/default.tfstate` is missing from the
bucket. It creates the bucket, grants the CI account `roles/storage.objectAdmin` on it and seeds
it from the last committed `terraform.tfstate`. It relies on the CI account's legacy
project-level `roles/storage.admin`, so it must run before the first apply removes that role.

The manual equivalent, as a project owner:

```bash
PROJECT=timerapp-2997d
BUCKET=gs://timerapp-2997d-tfstate
CI_SA=github-actions@timerapp-2997d.iam.gserviceaccount.com

# 1. Create a private, versioned state bucket
gcloud storage buckets create "$BUCKET" --project="$PROJECT" --location=us-central1 \
  --uniform-bucket-level-access --public-access-prevention
gcloud storage buckets update "$BUCKET" --versioning

# 2. Let CI read/write/lock the state (bucket-level only, not project-wide)
gcloud storage buckets add-iam-policy-binding "$BUCKET" \
  --member="serviceAccount:$CI_SA" --role=roles/storage.objectAdmin

# 3. Migrate the old local state into the bucket.
#    terraform.tfstate is no longer tracked; restore the last committed copy if it is not on disk:
#    git show "$(git log -1 --format=%H --diff-filter=D -- infrastructure/terraform.tfstate)^:infrastructure/terraform.tfstate" \
#      > infrastructure/terraform.tfstate
gcloud auth application-default login
cd infrastructure
terraform init -migrate-state        # answer "yes" to copy the local state to GCS
terraform state list                 # sanity check

# 4. Reconcile: the committed state dates from Nov 2025 and CI never wrote its changes back.
terraform plan -refresh-only -var-file=terraform.tfvars
terraform apply -refresh-only -var-file=terraform.tfvars

# 5. Remove the local copies (keep an offline backup if you like; they are no longer used)
rm terraform.tfstate terraform.tfstate.backup
```

> **Stale entries in the old state.** The committed state still tracks resources that are no
> longer in the configuration, e.g. `google_cloudfunctions_function.cleanup_function` (a 1st gen
> function named `scheduledRoomCleanup` – the same name as the current 2nd gen function) and
> `google_firebase_database_instance.default` (an extra RTDB instance
> `timerapp-2997d-terraform-rtdb`). `removed.tf` makes Terraform *forget* these instead of
> deleting them; check in the console whether they still exist and delete them by hand if
> they are really unused.

## CI permissions

CI authenticates with Workload Identity Federation as
`github-actions@timerapp-2997d.iam.gserviceaccount.com` (no keys). Its roles are defined in
`iam-and-sa.tf`:

| Role | Scope | Why |
|------|-------|-----|
| `roles/cloudfunctions.developer` | project | Create/update 2nd gen functions |
| `roles/run.developer` | project | 2nd gen functions run on Cloud Run |
| `roles/artifactregistry.writer` | project | Function images / cleanup policy check |
| `roles/cloudbuild.builds.editor` | project | Function builds |
| `roles/cloudscheduler.admin` | project | `onSchedule` jobs (`firebase-schedule-*`) |
| `roles/firebasehosting.admin` | project | `firebase deploy --only hosting` |
| `roles/firebasedatabase.admin` | project | `firebase deploy --only database` (rules) |
| `roles/serviceusage.serviceUsageConsumer` | project | Use (not enable) APIs |
| `roles/viewer` | project | Read-only `terraform plan` refresh |
| `roles/serviceusage.apiKeysViewer` | project | Read the web app API key for the `firebase_*` outputs |
| `roles/iam.serviceAccountUser` | default compute SA only | Functions runtime / build / scheduler identity |
| `roles/storage.legacyBucketReader` | `timerapp-2997d-firebase-storage` | `terraform plan` refresh of the bucket |
| `roles/storage.objectAdmin` | `timerapp-2997d-tfstate` (granted at bootstrap) | Read/write/lock Terraform state |

**Dropped** (roadmap 2.6): `roles/resourcemanager.projectIamAdmin`, `roles/iam.securityAdmin`,
`roles/iam.workloadIdentityPoolAdmin`, `roles/firebase.admin`, `roles/cloudfunctions.admin`,
`roles/compute.admin`, `roles/pubsub.admin`, project-wide `roles/storage.admin` and
project-wide `roles/iam.serviceAccountUser`. CI can no longer change project IAM, service
accounts, Workload Identity or enabled APIs.

**Trade-off.** This configuration also manages IAM bindings, service accounts, Workload
Identity and APIs. CI can still *plan* them (read-only), and `apply` succeeds as long as the plan
has no changes CI is not allowed to make. Any change to those resources (e.g. editing
`iam-and-sa.tf`) must be applied by a project owner locally; otherwise the CI apply fails with
`403 Permission denied`. That is intentional: a compromised workflow can't grant itself or anyone
else more access.

### Applying this change (project owner, once)

After the remote state bootstrap above, and **before merging** (otherwise CI, which still holds
the old broad roles, would try to apply the IAM changes to itself):

```bash
gcloud auth application-default login   # as a project owner
cd infrastructure
terraform init
terraform plan -var-file=terraform.tfvars   # review: removes the leftovers and old roles,
                                            # adds the roles listed above
terraform apply -var-file=terraform.tfvars
```

Notes:

- Deploys now *update* existing functions. Adding a **new** scheduled or HTTPS function makes
  the Firebase CLI set the Cloud Run invoker policy (`run.services.setIamPolicy`), which
  `roles/run.developer` does not allow. Deploy a new function once as an owner, or temporarily
  grant `roles/run.admin`.
- The default compute service account often has `roles/editor`. See "Functions runtime
  account" below to move the functions to a dedicated least-privilege account.

## Functions runtime account

`iam-and-sa.tf` creates `timer-functions-runtime@…` with only `roles/firebasedatabase.admin`,
`roles/logging.logWriter`, `roles/eventarc.eventReceiver` and `roles/run.invoker`, and lets CI act
as it. The functions keep running as the default compute service account until you opt in:

1. Apply Terraform as an owner (above) and note the output
   `functions_runtime_service_account_email`.
2. Add it as the GitHub repository **variable** (not secret) `FUNCTIONS_RUNTIME_SERVICE_ACCOUNT`.
   The deploy job writes it to `functions/.env` as `RUNTIME_SERVICE_ACCOUNT`, and
   `functions/index.js` passes it to `setGlobalOptions({ serviceAccount })`.
3. After the next deploy has succeeded, remove `roles/editor` from the default compute service
   account if nothing else in the project needs it (Cloud Build still uses that account to build
   2nd gen functions; it needs `roles/cloudbuild.builds.builder`, `roles/logging.logWriter` and
   `roles/artifactregistry.writer`).

## Firebase CLI authentication in CI

The deploy job authenticates with `google-github-actions/auth` (Workload Identity Federation,
`create_credentials_file: true`). The action exports `GOOGLE_APPLICATION_CREDENTIALS`, which the
Firebase CLI uses as Application Default Credentials, so `firebase deploy` runs without
`--token`. The old long-lived `FIREBASE_DEPLOY_TOKEN` secret is no longer used:

1. Revoke the token: `firebase logout --token <token>` (or remove the "Firebase CLI" access at
   <https://myaccount.google.com/permissions> for the account that ran `firebase login:ci`).
2. Delete the `FIREBASE_DEPLOY_TOKEN` secret under
   <https://github.com/cemakpolat/timer-app/settings/secrets/actions>.

## Local usage

```bash
gcloud auth application-default login
cd infrastructure
terraform init
terraform plan -var-file=terraform.tfvars
```

`terraform.tfvars` only holds non-secret settings (project id, region, GitHub repo) and is
tracked on purpose.
