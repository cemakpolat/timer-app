# CI/CD

Two GitHub Actions workflows live in `.github/workflows/`:

- `deploy.yml` (**Deploy to GCP**): checks, infrastructure, build and deployment
- `destroy.yml` (**Destroy Infrastructure**): manual `terraform destroy`

## Triggers

| Event | What runs |
|-------|-----------|
| Pull request to `main` or `develop` | `test`, `e2e`, `infrastructure` (plan only), `build` |
| Push to `main` | all jobs, including `terraform apply` and the Firebase deploy |

## Jobs in `deploy.yml`

```
test ─┬─► infrastructure ──► build ──► deploy (push to main only)
e2e  ─┘
```

1. **test** (gates everything else)
   - `npm ci`
   - lint: `npm run lint` (`eslint src --max-warnings=0`)
   - unit tests: `npm test` (Vitest, single run)
   - database rules tests: Java 21, `npm run test:rules` (RTDB emulator)
   - Cloud Functions tests: `npm ci --prefix functions && npm test --prefix functions`
1. **e2e** (also gates everything else, runs in parallel with `test`)
   - Java 21 for the Firebase emulators, `npx playwright install --with-deps chromium`
   - `npm run test:e2e`: Playwright against a production build served by `vite preview`,
     wired to the Realtime Database and Auth emulators (project `demo-timerapp`, real rules)
   - uploads the Playwright report and traces as an artifact when it fails
2. **infrastructure**
   - Signs in to Google Cloud with Workload Identity Federation as
     `github-actions@timerapp-2997d.iam.gserviceaccount.com`
   - **Bootstrap Terraform state bucket**: on the first run creates `gs://timerapp-2997d-tfstate`
     (versioned), grants CI `roles/storage.objectAdmin` on it, seeds it with the last
     `terraform.tfstate` that was committed to git (hence `fetch-depth: 0`) and runs
     `terraform init -migrate-state`. Skipped once `terraform/state/default.tfstate` exists.
   - `terraform init` (state in `gs://timerapp-2997d-tfstate`), `validate`, `plan`
   - `terraform apply` of the saved plan on pushes to `main` only. This includes IAM, service
     accounts, Workload Identity and enabled APIs.
   - Reads the Firebase web config from the Terraform outputs (`firebase_api_key`,
     `firebase_auth_domain`, ...), writes it to a file, encrypts it with OpenSSL using the
     `CREDENTIALS_ENCRYPTION_KEY` secret and uploads it as an artifact (kept for one day)
3. **build**
   - Downloads and decrypts the config and exports it as `REACT_APP_FIREBASE_*`
   - `npm ci` and `npm run build`; on pushes to `main` the job fails if any Firebase value
     is missing
   - Uploads `build/` as the `react-build` artifact (kept for one day)
4. **deploy** (push to `main` only)
   - Signs in with Workload Identity Federation and creates a credentials file. The Firebase CLI
     uses it as Application Default Credentials, so no Firebase token is needed.
   - Installs `firebase-tools`, downloads `build/` and checks it contains `index.html` and
     `assets/`
   - `firebase deploy --only database` (rules from `infrastructure/database-rules.json`)
   - `npm ci --prefix functions`, then `firebase deploy --only functions --force`
   - `firebase deploy --only hosting`

The CI service account's roles and the reasoning behind them are documented in
[infrastructure/README.md](../infrastructure/README.md#ci-permissions). CI is the only place
Terraform is applied, so it keeps the admin roles Terraform needs (project IAM, service
accounts, Workload Identity, service usage, Functions, Pub/Sub, storage). Anyone who can push to
`main` can therefore change the project's IAM: protect the branch.

Terraform also grants the bindings the Firebase CLI would otherwise try (and fail) to add on
the first Functions deploy: `serviceAccountTokenCreator` for the Pub/Sub service agent,
`run.invoker` and `eventarc.eventReceiver` for the default compute service account, and
`eventarc.serviceAgent` for the Eventarc service agent.

Actions in use: `actions/checkout@v7`, `actions/setup-node@v7`, `actions/setup-java@v6`,
`actions/upload-artifact@v7`, `actions/download-artifact@v8`, `google-github-actions/auth@v3`,
`google-github-actions/setup-gcloud@v3`, `hashicorp/setup-terraform@v4`.

## Secrets

| Secret | Required | Use |
|--------|----------|-----|
| `CREDENTIALS_ENCRYPTION_KEY` | yes | Encrypts the Firebase web config passed between jobs |
| `REACT_APP_SUPPORT_PAYPAL_URL` | no | PayPal link in the support menu |

No Google Cloud keys or Firebase tokens are stored: authentication uses Workload Identity
Federation (configured in `infrastructure/workload-identity.tf`). The other
`REACT_APP_SUPPORT_*` variables from `.env.example` are not passed to the CI build.

## Destroy workflow

`destroy.yml` runs only via **Run workflow** (`workflow_dispatch`). It requires typing
`destroy-all` and a reason, shows a destroy plan and then runs `terraform destroy`. It removes
the Terraform-managed resources listed in [INFRASTRUCTURE.md](INFRASTRUCTURE.md), including the
Firebase web app registration and the CI service account. The Realtime Database and the Hosting
site are not managed by Terraform.

## Manual deployment

Normally not needed. As a project member, signed in with `firebase login`:

```bash
npm ci && npm run build
npm ci --prefix functions
firebase deploy --project timerapp-2997d --only database
firebase deploy --project timerapp-2997d --only functions
firebase deploy --project timerapp-2997d --only hosting
```

For Terraform, see [INFRASTRUCTURE.md](INFRASTRUCTURE.md).

## Troubleshooting

- **Lint or tests fail:** run `npm run lint`, `CI=true npm test` and
  `npm test --prefix functions` locally.
- **e2e fails:** download the `playwright-report` artifact and open a trace with
  `npx playwright show-trace test-results/<test>/trace.zip`, or run `npm run test:e2e` locally.
- **`terraform init` fails with "Backend initialization required" / bucket not found:** the
  bootstrap step should have created the bucket; check its log. It needs `storage.admin` on the
  project.
- **State lock timeout:** another plan/apply holds the GCS lock; wait, or after checking that no
  run is active, `terraform force-unlock <LOCK_ID>`.
- **`403 Permission denied` right after a role change:** IAM changes take a minute or two to
  propagate. Re-run the failed jobs.
- **Functions deploy fails with "Failed to set IAM policy" or a missing service agent
  permission:** the binding the Firebase CLI wants is missing from
  `functions_deploy_bindings` in `infrastructure/iam-and-sa.tf`; add it there. A re-run often
  helps on the very first deploy of a new trigger type.
- **Missing Firebase values in the build:** check the "Extract Firebase Credentials" step of the
  infrastructure job and that `CREDENTIALS_ENCRYPTION_KEY` is set.
