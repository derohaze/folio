# SignPath Foundation setup — Folio

Status: **SIGNING NOT AVAILABLE UNDER CURRENT LICENSE**.

SignPath Foundation requires an OSI-approved open-source license. Folio now uses
the PolyForm Noncommercial License 1.0.0, which is not OSI-approved, so the
Foundation application cannot be approved unless the license changes. Keep the
workflow configuration for a signing certificate/service, but do not claim that
any build is signed until a signature is actually verified. Without signing, every
release is published as an explicitly marked `UNSIGNED` build.

## 1. Eligibility check (prepared)

| Requirement (signpath.org/terms.html) | Folio status |
| --- | --- |
| No malware / unwanted programs | Yes — local-first document editor; no telemetry or bypass tools |
| OSI-approved license, no commercial dual license | Not met — PolyForm Noncommercial 1.0.0 is not OSI-approved |
| No proprietary components | Yes — only open-source dependencies; Typst is downloaded unchanged from upstream and hash-verified |
| Actively maintained and already released | Public repository with GitHub Releases; owner must confirm active maintenance |
| Documented functionality | README + app UI |
| Code signing policy on home page / download page | `docs/security/CODE_SIGNING_POLICY.md`, linked from README |
| Privacy policy | `docs/security/PRIVACY_POLICY.md`, linked from README |
| MFA on GitHub and SignPath | Owner must enable MFA on the GitHub account |
| Authors / reviewers / approvers defined | Defined in the policy; add maintainers when the team grows |
| Builds reproducible from repository source | GitHub Actions workflow only; no local signing |

## 2. Application steps (owner, in a browser)

1. Sign in at https://signpath.org/ with the GitHub account `derohaze` (MFA enabled).
2. Apply for the free Open Source plan for `https://github.com/derohaze/folio`.
3. Provide project description, homepage/download page (`GitHub Releases`), license (must be OSI-approved), and point to `docs/security/CODE_SIGNING_POLICY.md` and `docs/security/PRIVACY_POLICY.md`.
4. Confirm legal authority to agree to the SignPath Foundation conditions on behalf of the project.
5. Wait for approval e-mail. Approval is manual and can take days or weeks; eligibility is not guaranteed.

## 3. SignPath project configuration (after approval)

Create or confirm these items in the SignPath project:

* **Project slug:** matching the `SIGNPATH_PROJECT_SLUG` repository variable, for example `folio`.
* **Signing policy slug:** `release-signing` (manual approval by the approver for each release). Release managers must confirm builds before signing.
* **Artifact configuration slug:** `folio-installer`. Paste the XML from `.github/signpath/folio-installer.xml`.
  It enforces `product-name="Folio"` and `product-version="${version}"` metadata and signs the NSIS installer with Authenticode.
* **GitHub connector:** connect the GitHub repository through SignPath's GitHub Actions integration and create an API token with submitter permission.

## 4. GitHub repository configuration

Add these under **Settings → Secrets and variables → Actions**:

| Type | Name | Value |
| --- | --- | --- |
| Secret | `SIGNPATH_API_TOKEN` | API token from SignPath |
| Variable | `SIGNPATH_ORGANIZATION_ID` | Organization ID from SignPath |
| Variable | `SIGNPATH_PROJECT_SLUG` | SignPath project slug |
| Variable | `SIGNPATH_SIGNING_POLICY_SLUG` | Optional; defaults to `release-signing` |
| Variable | `SIGNPATH_ARTIFACT_CONFIG_SLUG` | Optional; defaults to `folio-installer` |

Never put the token in the repository. The workflow reads it only from secrets.

## 5. Release flow (automated)

1. Push to `main` or push a tag `v<brand.json version>`. Every push to `main` builds and releases the latest commit automatically.
2. `build` job builds the unsigned installer and uploads `folio-windows-x64-unsigned`.
3. `sign` job submits the artifact to SignPath with `version`, waits for completion, then verifies:
   * `Get-AuthenticodeSignature` → `Status = Valid`, signer subject contains `SignPath Foundation`, timestamp present.
   * Certificate chain builds with online revocation check.
   * `signtool verify /pa /all /v` succeeds.
   * Writes `SHA256SUMS.txt` for the signed file.
4. `release` job re-verifies the signed installer and the checksum file, then uploads the signed installer and `SHA256SUMS.txt` to the GitHub Release. If the signature is missing or invalid, the job fails and nothing is published.

If `SIGNPATH_API_TOKEN` or the required variables are missing, the `sign` job
reports a warning, and the `release` job publishes the installer as
`Folio-windows-x64-setup-UNSIGNED.exe` with an explicit unsigned warning and
checksum. An unsigned build is never published as signed.

## 6. After the first signed release

* Download the release installer through a browser (HTTPS) so Mark of the Web is set.
* On clean Windows 10 x64 and Windows 11 x64 with Defender and SmartScreen enabled, record:
  `Get-AuthenticodeSignature`, `signtool verify /pa /all /v`, `Get-FileHash -Algorithm SHA256`, and the SmartScreen prompt.
* Remember: signature validity does not remove SmartScreen warnings instantly. New signed releases build reputation over time. Report status as `SMARTSCREEN WARNING STILL PRESENT` or `SMARTSCREEN VERIFIED CLEAN` only from real observations.
