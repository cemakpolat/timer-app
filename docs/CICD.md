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
   - Cloud Functions tests: `npm ci --prefix functions && npm test --prefix functions`
1. **e2e** (also gates everything else, runs in parallel with `test`)
   - Java 21 for the Firebase emulators, `npx playwright install --with-deps chromium`
   - `npm run test:e2e`: Playwright against a production build served by `vite preview`,
     wired to the Realtime Database and Auth emulators (project `demo-timerapp`, real rules)
   - uploads the Playwright report and traces as an artifact when it fails
2. **infrastructure**
   - Signs in to Google Cloud with Workload Identity Federation as
     `github-actions@timerapp-2997d.iam.gserviceaccount.com`
   - `terraform init` (state in `gs://timerapp-2997d-tfstate`), `validate`, `plan`
   - `terraform apply` of the saved plan on pushes to `main` only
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
[infrastructure/README.md](../infrastructure/README.md#ci-permissions). Changes to IAM, service
accounts, Workload Identity or enabled APIs can't be applied by CI and must be applied by a
project owner.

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
- **`terraform init` fails:** the state bucket must exist and CI needs
  `roles/storage.objectAdmin` on it (see the bootstrap in
  [infrastructure/README.md](../infrastructure/README.md#remote-state)).
- **State lock timeout:** another plan/apply holds the GCS lock; wait, or after checking that no
  run is active, `terraform force-unlock <LOCK_ID>`.
- **`403 Permission denied` on apply:** the plan changes something CI isn't allowed to change;
  apply it locally as a project owner.
- **Missing Firebase values in the build:** check the "Extract Firebase Credentials" step of the
  infrastructure job and that `CREDENTIALS_ENCRYPTION_KEY` is set.
